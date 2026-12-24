import re
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import HTTPException, Request, Response

from .config import ALLOWED_ORIGINS, GS_PORT, SESSION_TTL_HOURS
from .db import get_connection, utc_now_iso
from .security import generate_session_token, hash_token, SlidingWindowRateLimiter

SESSION_COOKIE_NAME = 'gs_session'
EMAIL_RE = re.compile(r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$')
USERNAME_RE = re.compile(r'^[a-zA-Z0-9_-]{3,20}$')
HEX_COLOR_RE = re.compile(r'^#[0-9a-fA-F]{6}$')
VALID_VISORS = {'CYAN_CHROME', 'GOLD_MIRROR', 'EMERALD_HUD', 'OBSIDIAN_STEALTH', 'AMETHYST_PRISM'}

auth_rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get('x-forwarded-for', '').split(',')[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else 'unknown'


def enforce_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    allowed, retry_after = auth_rate_limiter.check_and_record(key, max_requests, window_seconds)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f'Too many requests. Please try again in {retry_after} seconds.',
            headers={'Retry-After': str(retry_after)},
        )


def check_csrf_origin(request: Request) -> None:
    origin = request.headers.get('origin')
    if not origin:
        return
    host_origin_http = f'http://{request.url.hostname}' + (f':{request.url.port}' if request.url.port else '')
    host_origin_https = f'https://{request.url.hostname}' + (f':{request.url.port}' if request.url.port else '')
    default_local = {
        f'http://127.0.0.1:{GS_PORT}',
        f'http://localhost:{GS_PORT}',
        host_origin_http,
        host_origin_https,
    }
    if origin in default_local or origin in ALLOWED_ORIGINS:
        return
    raise HTTPException(status_code=403, detail='Origin not permitted.')


def validate_password_strength(password: str) -> Optional[str]:
    if not isinstance(password, str) or len(password) < 8:
        return 'Password must be at least 8 characters long.'
    if len(password) > 128:
        return 'Password cannot exceed 128 characters.'
    has_letter = any(c.isalpha() for c in password)
    has_digit = any(c.isdigit() for c in password)
    if not (has_letter and has_digit):
        return 'Password must contain at least one letter and one number.'
    return None


def _extract_raw_session_token(request: Request) -> Optional[str]:
    cookie_tok = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_tok:
        return cookie_tok
    auth_header = request.headers.get('authorization', '')
    if auth_header.lower().startswith('bearer '):
        tok = auth_header[7:].strip()
        if tok:
            return tok
    return None


def _set_session_cookie(response: Optional[Response], raw_token: str, request: Request) -> None:
    if response is None:
        return
    is_https = request.url.scheme == 'https'
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite='lax',
        secure=is_https,
        max_age=SESSION_TTL_HOURS * 3600,
        path='/',
    )


def create_session_for_user(conn, user_id: int, response: Response, request: Request) -> str:
    raw_token = generate_session_token()
    token_h = hash_token(raw_token)
    now = datetime.now(timezone.utc)
    expires = (now + timedelta(hours=SESSION_TTL_HOURS)).isoformat()
    conn.execute(
        'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
        (token_h, user_id, expires, now.isoformat()),
    )
    _set_session_cookie(response, raw_token, request)
    return raw_token


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path='/')


def get_session_user(request: Request, response: Optional[Response] = None) -> Optional[dict]:
    raw_token = _extract_raw_session_token(request)
    if not raw_token:
        return None
    token_h = hash_token(raw_token)
    conn = get_connection()
    try:
        row = conn.execute(
            '''
            SELECT u.id, u.email, u.username, u.email_verified, u.auth_provider, u.created_at, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            ''',
            (token_h,),
        ).fetchone()
        if not row:
            return None
        now = datetime.now(timezone.utc)
        expires_dt = datetime.fromisoformat(row['expires_at'])
        if expires_dt <= now:
            conn.execute('DELETE FROM sessions WHERE token_hash = ?', (token_h,))
            conn.commit()
            return None

        # Sliding session renewal: refresh lifetime whenever > 25% of TTL has elapsed
        renew_threshold = timedelta(hours=SESSION_TTL_HOURS * 0.75)
        if expires_dt - now < renew_threshold:
            new_expires = (now + timedelta(hours=SESSION_TTL_HOURS)).isoformat()
            conn.execute('UPDATE sessions SET expires_at = ? WHERE token_hash = ?', (new_expires, token_h))
            conn.commit()
            _set_session_cookie(response, raw_token, request)

        return {
            'id': row['id'],
            'email': row['email'],
            'username': row['username'],
            'email_verified': bool(row['email_verified']),
            'auth_provider': row['auth_provider'] or 'local',
            'created_at': row['created_at'],
        }
    finally:
        conn.close()


def require_user(request: Request) -> dict:
    user = get_session_user(request)
    if not user:
        raise HTTPException(status_code=401, detail='Authentication required.')
    return user


def fetch_user_bundle(conn, user_id: int) -> dict:
    profile_row = conn.execute(
        'SELECT explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at FROM player_profiles WHERE user_id = ?',
        (user_id,),
    ).fetchone()
    if not profile_row:
        u_row = conn.execute('SELECT username FROM users WHERE id = ?', (user_id,)).fetchone()
        fallback_name = (u_row['username'][:16] if u_row else 'Explorer')
        conn.execute(
            '''
            INSERT OR IGNORE INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
            VALUES (?, ?, '#e2e8f0', 'CYAN_CHROME', '#38bdf8', '{}', ?)
            ''',
            (user_id, fallback_name, utc_now_iso()),
        )
        conn.commit()
        profile_row = conn.execute(
            'SELECT explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at FROM player_profiles WHERE user_id = ?',
            (user_id,),
        ).fetchone()
    record_rows = conn.execute(
        'SELECT mode, level_key, best_time_ms, best_score, best_coins, wins, matches_played, updated_at FROM game_records WHERE user_id = ?',
        (user_id,),
    ).fetchall()

    profile = None
    if profile_row:
        import json
        try:
            settings = json.loads(profile_row['settings_json'] or '{}')
        except Exception:
            settings = {}
        profile = {
            'explorerName': profile_row['explorer_name'],
            'suitColor': profile_row['suit_color'],
            'visorFinish': profile_row['visor_finish'],
            'trimColor': profile_row['trim_color'],
            'settings': settings,
            'updatedAt': profile_row['updated_at'],
        }

    records = [
        {
            'mode': r['mode'],
            'levelKey': r['level_key'],
            'bestTimeMs': r['best_time_ms'],
            'bestScore': r['best_score'],
            'bestCoins': r['best_coins'],
            'wins': r['wins'],
            'matchesPlayed': r['matches_played'],
            'updatedAt': r['updated_at'],
        }
        for r in record_rows
    ]
    return {'profile': profile, 'records': records}
