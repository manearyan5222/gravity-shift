"""
Phone-as-Controller pairing API & low-latency validated WebSocket relay.
Security properties:
- Uses random, short-lived (10m) pairing tokens and separate PC host secrets.
- Never includes passwords, session cookies, or account tokens in QR URLs.
- Strictly binds one controller session to the single PC host WebSocket that created it
  (enforcing participant isolation in multiplayer).
- Enforces finite numeric bounds and sliding-window rate limits (max 90 msgs/sec).
- Zeros all movement inputs cleanly on controller disconnect and supports 5m reconnect.
"""

from dataclasses import dataclass, field
import secrets
import socket
import time
from typing import Optional

from urllib.parse import parse_qs, urlparse
from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from .auth_utils import check_csrf_origin, enforce_rate_limit, get_client_ip, get_session_user
from .config import GS_PORT
from .qr_gen import render_qr_svg
from .security import SlidingWindowRateLimiter, hash_token

router = APIRouter(prefix='/api/controller', tags=['controller'])
ws_router = APIRouter(tags=['controller-ws'])

CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
PAIR_TTL_SECONDS = 600
MAX_MESSAGES_PER_SEC = 90
VALID_GRAVITY_DIRS = {'DOWN', 'UP', 'LEFT', 'RIGHT', 'FORWARD', 'BACKWARD'}


def detect_lan_ip() -> str:
    """Return the host's LAN IPv4 address so phones on the same Wi-Fi can reach the server."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.settimeout(0.25)
            s.connect(('10.255.255.255', 1))
            ip = s.getsockname()[0]
            if ip and not ip.startswith('127.'):
                return ip
    except OSError:
        pass
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith('127.'):
                return ip
    except OSError:
        pass
    return '127.0.0.1'


def _clamp_float(val, low: float, high: float) -> float:
    try:
        f = float(val)
    except (TypeError, ValueError):
        return 0.0
    if f != f:  # NaN check
        return 0.0
    return max(low, min(high, f))


@dataclass
class ControllerSession:
    code: str
    host_secret_hash: str
    pairing_token_hash: str
    created_at: float
    expires_at: float
    owner_user_id: Optional[int]
    owner_label: str
    lan_url: str
    code_claimed: bool = False
    phone_connected: bool = False
    host_ws: Optional[WebSocket] = None
    phone_ws: Optional[WebSocket] = None
    rate_limiter: SlidingWindowRateLimiter = field(default_factory=SlidingWindowRateLimiter)


class ControllerHub:
    def __init__(self) -> None:
        self.sessions: dict[str, ControllerSession] = {}

    def _purge_expired(self) -> None:
        now = time.time()
        expired = [k for k, v in self.sessions.items() if now > v.expires_at]
        for k in expired:
            self.sessions.pop(k, None)

    def _new_code(self) -> str:
        for _ in range(30):
            code = ''.join(secrets.choice(CODE_ALPHABET) for _ in range(6))
            if code not in self.sessions:
                return code
        return ''.join(secrets.choice(CODE_ALPHABET) for _ in range(8))

    def create_session(self, owner_user: Optional[dict], base_lan_url: str) -> tuple[ControllerSession, str, str, str]:
        self._purge_expired()
        code = self._new_code()
        host_secret = secrets.token_urlsafe(24)
        pairing_token = secrets.token_urlsafe(24)
        now = time.time()
        controller_url = f'{base_lan_url}/controller?code={code}&pt={pairing_token}'
        label = owner_user['username'] if owner_user else 'PC Host'
        sess = ControllerSession(
            code=code,
            host_secret_hash=hash_token(host_secret),
            pairing_token_hash=hash_token(pairing_token),
            created_at=now,
            expires_at=now + PAIR_TTL_SECONDS,
            owner_user_id=owner_user['id'] if owner_user else None,
            owner_label=label,
            lan_url=base_lan_url,
        )
        self.sessions[code] = sess
        qr_svg = render_qr_svg(controller_url)
        return sess, host_secret, pairing_token, qr_svg

    def get_session(self, code: str) -> Optional[ControllerSession]:
        self._purge_expired()
        clean = (code or '').strip().upper()
        return self.sessions.get(clean)


hub = ControllerHub()


class ManualClaimPayload(BaseModel):
    code: str = Field(..., min_length=4, max_length=12)
    pt: Optional[str] = Field(default=None, max_length=128)


@router.post('/pair')
def create_pairing_session(request: Request):
    check_csrf_origin(request)
    enforce_rate_limit(f'pair:{get_client_ip(request)}', max_requests=20, window_seconds=120)

    user = get_session_user(request)
    lan_ip = detect_lan_ip()
    scheme = request.headers.get('x-forwarded-proto', request.url.scheme or 'http')
    port = request.url.port or GS_PORT

    # Replace loopback hostname with detected LAN IP so phone cameras on Wi-Fi reach this PC
    req_host = (request.url.hostname or '').strip().lower()
    is_loopback = req_host in {'', '127.0.0.1', 'localhost', '::1'}
    target_host = lan_ip if is_loopback else req_host
    port_suffix = '' if ((scheme == 'http' and port == 80) or (scheme == 'https' and port == 443)) else f':{port}'
    base_url = f'{scheme}://{target_host}{port_suffix}'

    sess, host_secret, pairing_token, qr_svg = hub.create_session(user, base_url)
    return {
        'code': sess.code,
        'hostSecret': host_secret,
        'pairingToken': pairing_token,
        'expiresIn': PAIR_TTL_SECONDS,
        'lanIp': lan_ip,
        'isLoopbackOnly': target_host == '127.0.0.1',
        'controllerUrl': f'{base_url}/controller?code={sess.code}&pt={pairing_token}',
        'qrSvg': qr_svg,
        'ownerLabel': sess.owner_label,
    }


@router.post('/claim')
def claim_manual_code(payload: ManualClaimPayload, request: Request):
    enforce_rate_limit(f'claim:{get_client_ip(request)}', max_requests=20, window_seconds=120)
    sess = hub.get_session(payload.code)
    if not sess:
        raise HTTPException(status_code=404, detail='Pairing code invalid or expired. Generate a new QR/code on PC.')

    # If client already scanned a QR with pt, verify directly
    if payload.pt:
        if hash_token(payload.pt) != sess.pairing_token_hash:
            raise HTTPException(status_code=403, detail='Invalid pairing token for this session.')
        return {'ok': True, 'code': sess.code, 'pairingToken': payload.pt, 'ownerLabel': sess.owner_label}

    # Manual 6-char code exchange is single-claim while unclaimed so third parties cannot hijack
    if sess.phone_connected or sess.code_claimed:
        raise HTTPException(
            status_code=409,
            detail='This pairing code was already claimed. Scan the QR code or click Regenerate Code on PC.',
        )

    fresh_pt = secrets.token_urlsafe(24)
    sess.pairing_token_hash = hash_token(fresh_pt)
    sess.code_claimed = True
    return {'ok': True, 'code': sess.code, 'pairingToken': fresh_pt, 'ownerLabel': sess.owner_label}


@router.post('/decode-qr')
async def decode_qr_image(request: Request):
    """Decode a raw QR image body uploaded from a phone (works over plain HTTP LAN Wi-Fi, no extra deps)."""
    enforce_rate_limit(f'decode_qr:{get_client_ip(request)}', max_requests=25, window_seconds=120)
    raw = await request.body()
    if not raw or len(raw) > 4 * 1024 * 1024:
        raise HTTPException(status_code=400, detail='Please upload a valid QR image (max 4 MB).')
    try:
        import cv2
        import numpy as np
        arr = np.frombuffer(raw, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError('Unreadable image')
        det = cv2.QRCodeDetector()
        text, _, _ = det.detectAndDecode(img)
        if not text:
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            text, _, _ = det.detectAndDecode(gray)
        if not text:
            padded = cv2.copyMakeBorder(img, 24, 24, 24, 24, cv2.BORDER_CONSTANT, value=(255, 255, 255))
            text, _, _ = det.detectAndDecode(padded)
            if not text:
                pgray = cv2.cvtColor(padded, cv2.COLOR_BGR2GRAY)
                text, _, _ = det.detectAndDecode(pgray)
    except Exception:
        raise HTTPException(status_code=400, detail='Could not read that image. Try a clearer photo or enter the code manually.')
    if not text:
        raise HTTPException(status_code=422, detail='No QR code found in the photo. Move closer or enter the 6-character code manually.')

    parsed = urlparse(text.strip())
    qs = parse_qs(parsed.query)
    code = (qs.get('code', [''])[0] or '').strip().upper()
    pt = (qs.get('pt', [''])[0] or '').strip()
    if not code or not pt:
        raise HTTPException(status_code=422, detail='That QR code is not a Gravity Shift pairing code.')
    sess = hub.get_session(code)
    if not sess or hash_token(pt) != sess.pairing_token_hash:
        raise HTTPException(status_code=403, detail='Pairing QR expired or invalid. Tap Connect & Generate QR on PC.')
    return {'ok': True, 'code': sess.code, 'pairingToken': pt, 'ownerLabel': sess.owner_label}


@ws_router.websocket('/ws/controller-host/{code}')
async def host_ws_endpoint(websocket: WebSocket, code: str):
    host_secret = websocket.query_params.get('hostSecret', '')
    sess = hub.get_session(code)
    if not sess or not host_secret or hash_token(host_secret) != sess.host_secret_hash:
        await websocket.close(code=4401, reason='Invalid host secret or expired session')
        return

    await websocket.accept()
    if sess.host_ws and sess.host_ws is not websocket:
        try:
            await sess.host_ws.close(code=4000, reason='Replaced by newer host tab')
        except Exception:
            pass
    sess.host_ws = websocket
    sess.expires_at = max(sess.expires_at, time.time() + PAIR_TTL_SECONDS)

    await websocket.send_json({
        'type': 'host_ready',
        'code': sess.code,
        'phoneConnected': sess.phone_connected,
        'expiresIn': max(0, int(sess.expires_at - time.time())),
    })

    try:
        while True:
            msg = await websocket.receive_json()
            if not isinstance(msg, dict):
                continue
            mtype = msg.get('type')
            if mtype == 'ping':
                await websocket.send_json({'type': 'pong'})
            elif mtype == 'disconnect_phone':
                if sess.phone_ws:
                    try:
                        await sess.phone_ws.send_json({'type': 'host_disconnected'})
                        await sess.phone_ws.close(code=4002, reason='Disconnected by PC host')
                    except Exception:
                        pass
                    sess.phone_ws = None
                sess.phone_connected = False
                await websocket.send_json({'type': 'status', 'phoneConnected': False})
            elif mtype == 'end_session':
                break
    except WebSocketDisconnect:
        pass
    finally:
        if sess.host_ws is websocket:
            sess.host_ws = None
            if sess.phone_ws:
                try:
                    await sess.phone_ws.send_json({'type': 'host_offline'})
                except Exception:
                    pass


@ws_router.websocket('/ws/controller/{code}')
async def phone_ws_endpoint(websocket: WebSocket, code: str):
    pt = websocket.query_params.get('pt', '')
    sess = hub.get_session(code)
    if not sess or not pt or hash_token(pt) != sess.pairing_token_hash:
        await websocket.close(code=4401, reason='Pairing link invalid or expired')
        return

    await websocket.accept()
    if sess.phone_ws and sess.phone_ws is not websocket:
        try:
            await sess.phone_ws.close(code=4000, reason='Controller reconnected from phone')
        except Exception:
            pass

    sess.phone_ws = websocket
    sess.phone_connected = True
    sess.code_claimed = True
    sess.expires_at = time.time() + PAIR_TTL_SECONDS

    await websocket.send_json({
        'type': 'paired',
        'code': sess.code,
        'ownerLabel': sess.owner_label,
        'hostOnline': sess.host_ws is not None,
    })

    if sess.host_ws:
        try:
            await sess.host_ws.send_json({
                'type': 'status',
                'phoneConnected': True,
                'code': sess.code,
            })
        except Exception:
            pass

    try:
        while True:
            msg = await websocket.receive_json()
            if not isinstance(msg, dict):
                continue
            allowed, retry_after = sess.rate_limiter.check_and_record('phone_ws', MAX_MESSAGES_PER_SEC, 1)
            if not allowed:
                await websocket.send_json({'type': 'rate_limited', 'retryAfter': retry_after})
                continue

            mtype = msg.get('type')
            if mtype == 'ping':
                await websocket.send_json({'type': 'pong', 'hostOnline': sess.host_ws is not None})
                continue

            if mtype == 'input':
                sess.expires_at = time.time() + PAIR_TTL_SECONDS
                raw_gdir = str(msg.get('gravityDir') or '').strip().upper()
                gdir = raw_gdir if raw_gdir in VALID_GRAVITY_DIRS else None
                clean_event = {
                    'type': 'remote_input',
                    'moveX': _clamp_float(msg.get('moveX', 0), -1.0, 1.0),
                    'moveY': _clamp_float(msg.get('moveY', 0), -1.0, 1.0),
                    'lookDx': _clamp_float(msg.get('lookDx', 0), -250.0, 250.0),
                    'lookDy': _clamp_float(msg.get('lookDy', 0), -250.0, 250.0),
                    'jump': bool(msg.get('jump', False)),
                    'jumpRelease': bool(msg.get('jumpRelease', False)),
                    'sprint': bool(msg.get('sprint', False)),
                    'shift': bool(msg.get('shift', False)),
                    'action': bool(msg.get('action', False)),
                    'view': bool(msg.get('view', False)),
                    'pause': bool(msg.get('pause', False)),
                    'gravityDir': gdir,
                }
                if sess.host_ws:
                    try:
                        await sess.host_ws.send_json(clean_event)
                    except Exception:
                        await websocket.send_json({'type': 'host_offline'})
    except WebSocketDisconnect:
        pass
    finally:
        if sess.phone_ws is websocket:
            sess.phone_ws = None
            sess.phone_connected = False
            if sess.host_ws:
                try:
                    # Immediately zero continuous analog sticks/sprint on disconnect
                    await sess.host_ws.send_json({
                        'type': 'remote_input',
                        'moveX': 0.0,
                        'moveY': 0.0,
                        'lookDx': 0.0,
                        'lookDy': 0.0,
                        'jump': False,
                        'jumpRelease': True,
                        'sprint': False,
                        'shift': False,
                        'action': False,
                        'view': False,
                        'pause': False,
                    })
                    await sess.host_ws.send_json({
                        'type': 'status',
                        'phoneConnected': False,
                        'code': sess.code,
                    })
                except Exception:
                    pass
