import re
import secrets
import time
import urllib.parse
from datetime import datetime, timedelta, timezone
import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from .auth_utils import (
    EMAIL_RE,
    SESSION_COOKIE_NAME,
    USERNAME_RE,
    _extract_raw_session_token,
    auth_rate_limiter,
    check_csrf_origin,
    clear_session_cookie,
    create_session_for_user,
    enforce_rate_limit,
    fetch_user_bundle,
    get_client_ip,
    get_session_user,
    require_user,
    validate_password_strength,
)
from .config import (
    GOOGLE_CLIENT_ID,
    RESET_TTL_MINUTES,
    get_google_client_ids,
    is_dev_mode,
    is_google_configured,
    is_smtp_configured,
)
from .db import get_connection, utc_now_iso
from .mailer import send_auth_email
from .security import generate_short_code, hash_password, hash_token, verify_password

# Precomputed dummy hash to equalize login latency when an account does not exist
_DUMMY_PW_HASH = hash_password(secrets.token_urlsafe(24))

router = APIRouter(prefix='/api/auth', tags=['auth'])


class RegisterPayload(BaseModel):
    email: str = Field(..., max_length=254)
    username: str = Field(..., max_length=32)
    password: str = Field(..., max_length=128)


class LoginPayload(BaseModel):
    identifier: str = Field(..., max_length=254)
    password: str = Field(..., max_length=128)


class VerifyEmailPayload(BaseModel):
    email: str = Field(..., max_length=254)
    code: str = Field(..., max_length=64)


class ForgotPasswordPayload(BaseModel):
    email: str = Field(..., max_length=254)


class ResetPasswordPayload(BaseModel):
    email: str = Field(..., max_length=254)
    code: str = Field(..., max_length=64)
    newPassword: str = Field(..., max_length=128)


class GoogleAuthPayload(BaseModel):
    idToken: str = Field(default='', max_length=4096)
    devEmail: str = Field(default='', max_length=254)
    devName: str = Field(default='', max_length=40)


def _slug_username(raw: str) -> str:
    clean = re.sub(r'[^a-zA-Z0-9_-]', '', raw.replace(' ', '_'))
    if len(clean) < 3:
        clean = f'pilot_{secrets.token_hex(2)}'
    return clean[:16]


def _pick_unique_username(conn, preferred: str) -> str:
    base = _slug_username(preferred)
    candidate = base
    suffix = 1
    while conn.execute('SELECT id FROM users WHERE LOWER(username) = LOWER(?)', (candidate,)).fetchone():
        tail = str(suffix)
        candidate = f'{base[:max(3, 18 - len(tail))]}{tail}'
        suffix += 1
        if suffix > 9999:
            candidate = f'pilot_{secrets.token_hex(3)}'
            break
    return candidate


def _verify_google_id_token(id_token: str) -> dict:
    allowed_auds = get_google_client_ids()
    if not allowed_auds:
        raise HTTPException(
            status_code=503,
            detail='Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).',
        )
    if not id_token or len(id_token) < 20:
        raise HTTPException(status_code=400, detail='Missing Google ID token.')
    url = 'https://oauth2.googleapis.com/tokeninfo?' + urllib.parse.urlencode({'id_token': id_token})
    try:
        resp = httpx.get(url, timeout=8.0)
    except Exception:
        raise HTTPException(status_code=502, detail='Could not reach Google token verification service.')
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail='Invalid or expired Google sign-in token.')
    info = resp.json()
    aud = str(info.get('aud', ''))
    iss = str(info.get('iss', ''))
    email = str(info.get('email', '')).strip().lower()
    sub = str(info.get('sub', '')).strip()
    email_verified = str(info.get('email_verified', '')).lower() == 'true'
    try:
        exp = int(info.get('exp', 0))
    except (TypeError, ValueError):
        exp = 0

    if aud not in allowed_auds:
        raise HTTPException(status_code=401, detail='Google token audience mismatch.')
    if iss not in ('https://accounts.google.com', 'accounts.google.com'):
        raise HTTPException(status_code=401, detail='Invalid Google token issuer.')
    if exp <= int(time.time()):
        raise HTTPException(status_code=401, detail='Google token has expired.')
    if not sub or not EMAIL_RE.match(email) or not email_verified:
        raise HTTPException(status_code=401, detail='Google account must have a verified email address.')

    return {
        'sub': sub,
        'email': email,
        'name': str(info.get('name') or info.get('given_name') or email.split('@')[0]).strip(),
    }


@router.get('/providers')
def get_auth_providers():
    configured = is_google_configured()
    return {
        'googleConfigured': configured,
        'googleClientId': GOOGLE_CLIENT_ID if configured else '',
        'devGoogleEnabled': bool(is_dev_mode() and not configured),
    }


@router.post('/google')
def google_sign_in(payload: GoogleAuthPayload, request: Request, response: Response):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    enforce_rate_limit(f'google:{ip}', max_requests=25 if is_dev_mode() else 12, window_seconds=60)

    if is_google_configured():
        claims = _verify_google_id_token(payload.idToken.strip())
    elif is_dev_mode() and payload.devEmail.strip():
        dev_email = payload.devEmail.strip().lower()
        if not EMAIL_RE.match(dev_email):
            raise HTTPException(status_code=400, detail='Enter a valid Google email address for local test sign-in.')
        dev_name = payload.devName.strip() or dev_email.split('@')[0]
        claims = {
            'sub': f'dev_google_{hash_token(dev_email)[:24]}',
            'email': dev_email,
            'name': dev_name[:20],
        }
    else:
        raise HTTPException(
            status_code=503,
            detail='Google Sign-In requires GOOGLE_CLIENT_ID to be set in .env for production.',
        )

    conn = get_connection()
    try:
        now = utc_now_iso()
        row = conn.execute(
            'SELECT id, email, username, email_verified, auth_provider, created_at FROM users WHERE google_sub = ?',
            (claims['sub'],),
        ).fetchone()

        if not row:
            # Link to existing email account if already registered
            row = conn.execute(
                'SELECT id, email, username, email_verified, google_sub, auth_provider, created_at FROM users WHERE email = ?',
                (claims['email'],),
            ).fetchone()
            if row:
                if row['google_sub'] and row['google_sub'] != claims['sub']:
                    raise HTTPException(status_code=409, detail='This email is already linked to a different Google account.')
                conn.execute(
                    '''
                    UPDATE users
                    SET google_sub = ?, email_verified = 1, auth_provider = 'google', updated_at = ?
                    WHERE id = ?
                    ''',
                    (claims['sub'], now, row['id']),
                )
            else:
                username = _pick_unique_username(conn, claims['name'] or claims['email'].split('@')[0])
                random_pw = hash_password(secrets.token_urlsafe(32))
                cur = conn.execute(
                    '''
                    INSERT INTO users (email, username, password_hash, email_verified, google_sub, auth_provider, created_at, updated_at)
                    VALUES (?, ?, ?, 1, ?, 'google', ?, ?)
                    ''',
                    (claims['email'], username, random_pw, claims['sub'], now, now),
                )
                user_id = cur.lastrowid
                conn.execute(
                    '''
                    INSERT INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
                    VALUES (?, ?, '#e2e8f0', 'CYAN_CHROME', '#38bdf8', '{}', ?)
                    ''',
                    (user_id, username[:16], now),
                )
                row = conn.execute(
                    'SELECT id, email, username, email_verified, auth_provider, created_at FROM users WHERE id = ?',
                    (user_id,),
                ).fetchone()

        raw_session = create_session_for_user(conn, row['id'], response, request)
        conn.commit()

        user = {
            'id': row['id'],
            'email': row['email'],
            'username': row['username'],
            'email_verified': True,
            'auth_provider': 'google',
            'created_at': row['created_at'],
        }
        bundle = fetch_user_bundle(conn, row['id'])
        out = {
            'authenticated': True,
            'user': user,
            **bundle,
            'devGoogle': bool(is_dev_mode() and not is_google_configured()),
        }
        if request.headers.get('x-client-platform') == 'android':
            out['nativeSessionToken'] = raw_session
        return out
    finally:
        conn.close()


def _delete_user_account_impl(request: Request, response: Response):
    check_csrf_origin(request)
    user = require_user(request)
    conn = get_connection()
    try:
        # Explicit deletes + ON DELETE CASCADE remove sessions, tokens, profile, and records
        conn.execute('DELETE FROM sessions WHERE user_id = ?', (user['id'],))
        conn.execute('DELETE FROM verification_tokens WHERE user_id = ?', (user['id'],))
        conn.execute('DELETE FROM game_records WHERE user_id = ?', (user['id'],))
        conn.execute('DELETE FROM player_profiles WHERE user_id = ?', (user['id'],))
        conn.execute('DELETE FROM users WHERE id = ?', (user['id'],))
        conn.commit()
    finally:
        conn.close()
    clear_session_cookie(response)
    return {
        'ok': True,
        'deleted': True,
        'authenticated': False,
        'message': 'Your account and associated game data have been permanently deleted.',
    }


@router.delete('/account')
def delete_account(request: Request, response: Response):
    return _delete_user_account_impl(request, response)


@router.post('/delete-account')
def delete_account_post(request: Request, response: Response):
    return _delete_user_account_impl(request, response)


def _issue_verification_token(conn, user_id: int, purpose: str, ttl_minutes: int) -> str:
    code = generate_short_code(8)
    now = datetime.now(timezone.utc)
    expires = (now + timedelta(minutes=ttl_minutes)).isoformat()
    # Invalidate any prior unused tokens for same user + purpose
    conn.execute(
        'UPDATE verification_tokens SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL',
        (now.isoformat(), user_id, purpose),
    )
    conn.execute(
        '''
        INSERT INTO verification_tokens (token_hash, user_id, purpose, expires_at, used_at, created_at)
        VALUES (?, ?, ?, ?, NULL, ?)
        ''',
        (hash_token(f'{purpose}:{user_id}:{code}'), user_id, purpose, expires, now.isoformat()),
    )
    return code


@router.get('/me')
def get_me(request: Request, response: Response):
    raw_token = _extract_raw_session_token(request)
    user = get_session_user(request, response=response)
    if not user:
        expired = bool(raw_token)
        if expired:
            clear_session_cookie(response)
        return {'authenticated': False, 'sessionExpired': expired, 'user': None, 'profile': None, 'records': []}
    conn = get_connection()
    try:
        bundle = fetch_user_bundle(conn, user['id'])
        return {'authenticated': True, 'sessionExpired': False, 'user': user, **bundle}
    finally:
        conn.close()


@router.post('/register')
def register(payload: RegisterPayload, request: Request, response: Response):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    enforce_rate_limit(f'reg:{ip}', max_requests=30 if is_dev_mode() else 10, window_seconds=60)

    email = payload.email.strip().lower()
    username = payload.username.strip()

    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail='Please enter a valid email address.')
    if not USERNAME_RE.match(username):
        raise HTTPException(
            status_code=400,
            detail='Username must be 3–20 characters (letters, numbers, underscore, or hyphen).',
        )
    pw_err = validate_password_strength(payload.password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    conn = get_connection()
    try:
        existing_email = conn.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
        if existing_email:
            raise HTTPException(status_code=409, detail='An account with that email already exists.')

        existing_user = conn.execute(
            'SELECT id FROM users WHERE LOWER(username) = LOWER(?)',
            (username,),
        ).fetchone()
        if existing_user:
            raise HTTPException(status_code=409, detail='That username is already taken.')

        now = utc_now_iso()
        pw_hash = hash_password(payload.password)
        cur = conn.execute(
            '''
            INSERT INTO users (email, username, password_hash, email_verified, created_at, updated_at)
            VALUES (?, ?, ?, 0, ?, ?)
            ''',
            (email, username, pw_hash, now, now),
        )
        user_id = cur.lastrowid

        conn.execute(
            '''
            INSERT INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
            VALUES (?, ?, '#e2e8f0', 'CYAN_CHROME', '#38bdf8', '{}', ?)
            ''',
            (user_id, username[:16], now),
        )

        verify_code = _issue_verification_token(conn, user_id, 'VERIFY_EMAIL', ttl_minutes=24 * 60)
        raw_session = create_session_for_user(conn, user_id, response, request)
        conn.commit()

        mail_result = send_auth_email(
            email,
            'Verify your GRAVITY SHIFT account',
            f'Welcome, {username}!\n\nYour email verification code is: {verify_code}\nThis code expires in 24 hours.',
        )

        user = {
            'id': user_id,
            'email': email,
            'username': username,
            'email_verified': False,
            'created_at': now,
        }
        bundle = fetch_user_bundle(conn, user_id)
        if mail_result['delivery'] == 'failed':
            msg = 'Account created, but verification email delivery failed. Check SMTP settings or click Resend Code.'
        elif mail_result['delivery'] == 'smtp':
            msg = 'Account created! Enter the 8-character verification code sent to your email.'
        elif is_dev_mode():
            msg = 'Account created! (Dev Mode: see code below or in data/dev_mail_outbox.log)'
        else:
            msg = 'Account created, but email delivery is not configured on this server.'

        out = {
            'authenticated': True,
            'user': user,
            **bundle,
            'mailDelivery': mail_result['delivery'],
            'deliveryError': mail_result.get('error'),
            'message': msg,
        }
        if is_dev_mode() and not is_smtp_configured():
            out['devVerificationCode'] = verify_code
        # For native mobile WebView bridge only when client explicitly requests native token storage
        if request.headers.get('x-client-platform') == 'android':
            out['nativeSessionToken'] = raw_session
        return out
    finally:
        conn.close()


@router.post('/login')
def login(payload: LoginPayload, request: Request, response: Response):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    ident = payload.identifier.strip().lower()
    enforce_rate_limit(f'login:{ip}', max_requests=15, window_seconds=60)
    enforce_rate_limit(f'login_id:{ident}', max_requests=8, window_seconds=60)

    if not ident or not payload.password:
        raise HTTPException(status_code=400, detail='Email/username and password are required.')

    conn = get_connection()
    try:
        row = conn.execute(
            '''
            SELECT id, email, username, password_hash, email_verified, created_at
            FROM users
            WHERE email = ? OR LOWER(username) = ?
            ''',
            (ident, ident),
        ).fetchone()

        if not row:
            verify_password(payload.password, _DUMMY_PW_HASH)
            raise HTTPException(status_code=401, detail='Invalid email/username or password.')
        if not verify_password(payload.password, row['password_hash']):
            raise HTTPException(status_code=401, detail='Invalid email/username or password.')

        raw_session = create_session_for_user(conn, row['id'], response, request)
        conn.commit()

        user = {
            'id': row['id'],
            'email': row['email'],
            'username': row['username'],
            'email_verified': bool(row['email_verified']),
            'created_at': row['created_at'],
        }
        bundle = fetch_user_bundle(conn, row['id'])
        out = {'authenticated': True, 'user': user, **bundle}
        if request.headers.get('x-client-platform') == 'android':
            out['nativeSessionToken'] = raw_session
        return out
    finally:
        conn.close()


@router.post('/logout')
def logout(request: Request, response: Response):
    check_csrf_origin(request)
    raw_token = _extract_raw_session_token(request)
    if raw_token:
        conn = get_connection()
        try:
            conn.execute('DELETE FROM sessions WHERE token_hash = ?', (hash_token(raw_token),))
            conn.commit()
        finally:
            conn.close()
    clear_session_cookie(response)
    return {'ok': True, 'authenticated': False}


@router.post('/verify-email')
def verify_email(payload: VerifyEmailPayload, request: Request):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    enforce_rate_limit(f'verify:{ip}', max_requests=10, window_seconds=60)

    email = payload.email.strip().lower()
    code = payload.code.strip().upper()
    if not email or not code:
        raise HTTPException(status_code=400, detail='Email and verification code are required.')

    conn = get_connection()
    try:
        user_row = conn.execute('SELECT id, email_verified FROM users WHERE email = ?', (email,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=400, detail='Invalid verification code.')
        if user_row['email_verified']:
            return {'ok': True, 'emailVerified': True, 'alreadyVerified': True, 'message': 'This email address is already verified.'}

        tok_hash = hash_token(f'VERIFY_EMAIL:{user_row["id"]}:{code}')
        tok = conn.execute(
            '''
            SELECT token_hash, expires_at, used_at
            FROM verification_tokens
            WHERE token_hash = ? AND user_id = ? AND purpose = 'VERIFY_EMAIL'
            ''',
            (tok_hash, user_row['id']),
        ).fetchone()
        if not tok:
            raise HTTPException(status_code=400, detail='Invalid verification code. Check the 8-character code and try again.')
        if tok['used_at'] is not None:
            raise HTTPException(status_code=400, detail='This verification code has already been used. Request a new code.')
        if datetime.fromisoformat(tok['expires_at']) <= datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail='Verification code has expired. Click Resend Code for a new one.')

        now = utc_now_iso()
        conn.execute('UPDATE verification_tokens SET used_at = ? WHERE token_hash = ?', (now, tok_hash))
        conn.execute('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?', (now, user_row['id']))
        conn.commit()
        return {'ok': True, 'emailVerified': True, 'message': 'Email address verified successfully.'}
    finally:
        conn.close()


@router.post('/resend-verification')
def resend_verification(request: Request):
    check_csrf_origin(request)
    user = require_user(request)
    enforce_rate_limit(f'resend:{user["id"]}', max_requests=4, window_seconds=120)

    conn = get_connection()
    try:
        if user.get('email_verified'):
            return {'ok': True, 'alreadyVerified': True, 'mailDelivery': 'none', 'message': 'Your email is already verified.'}
        code = _issue_verification_token(conn, user['id'], 'VERIFY_EMAIL', ttl_minutes=24 * 60)
        conn.commit()
        mail_result = send_auth_email(
            user['email'],
            'GRAVITY SHIFT — Verification Code',
            f'Hello {user["username"]},\n\nYour email verification code is: {code}\nValid for 24 hours.',
        )
        if mail_result['delivery'] == 'failed':
            raise HTTPException(
                status_code=502,
                detail='Verification email delivery failed. Please verify SMTP server configuration.',
            )
        out = {
            'ok': True,
            'mailDelivery': mail_result['delivery'],
            'message': (
                'A new verification code has been sent to your email.'
                if mail_result['delivery'] == 'smtp'
                else 'A new verification code has been issued (Dev Mode: see code below or data/dev_mail_outbox.log).'
            ),
        }
        if is_dev_mode() and not is_smtp_configured():
            out['devVerificationCode'] = code
        return out
    finally:
        conn.close()


@router.post('/forgot-password')
def forgot_password(payload: ForgotPasswordPayload, request: Request):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    email = payload.email.strip().lower()
    enforce_rate_limit(f'forgot:{ip}', max_requests=6, window_seconds=60)

    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail='Please enter a valid email address.')

    conn = get_connection()
    try:
        row = conn.execute('SELECT id, email, username FROM users WHERE email = ?', (email,)).fetchone()
        dev_code = None
        delivery = 'smtp' if is_smtp_configured() else ('dev_outbox' if is_dev_mode() else 'unconfigured')

        if row:
            code = _issue_verification_token(conn, row['id'], 'RESET_PASSWORD', ttl_minutes=RESET_TTL_MINUTES)
            conn.commit()
            mail_result = send_auth_email(
                row['email'],
                'GRAVITY SHIFT — Password Reset Code',
                f'Hello {row["username"]},\n\nYour password reset code is: {code}\nThis code expires in {RESET_TTL_MINUTES} minutes.',
            )
            delivery = mail_result['delivery']
            if is_dev_mode() and not is_smtp_configured():
                dev_code = code

        out = {
            'ok': True,
            'mailDelivery': delivery,
            'message': 'If an account with that email exists, a password reset code has been issued.',
        }
        if dev_code:
            out['devResetCode'] = dev_code
        return out
    finally:
        conn.close()


@router.post('/reset-password')
def reset_password(payload: ResetPasswordPayload, request: Request):
    check_csrf_origin(request)
    ip = get_client_ip(request)
    enforce_rate_limit(f'reset:{ip}', max_requests=8, window_seconds=60)

    email = payload.email.strip().lower()
    code = payload.code.strip().upper()
    pw_err = validate_password_strength(payload.newPassword)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)
    if not email or not code:
        raise HTTPException(status_code=400, detail='Email and reset code are required.')

    conn = get_connection()
    try:
        user_row = conn.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=400, detail='Invalid or expired reset code.')

        tok_hash = hash_token(f'RESET_PASSWORD:{user_row["id"]}:{code}')
        tok = conn.execute(
            '''
            SELECT token_hash, expires_at, used_at
            FROM verification_tokens
            WHERE token_hash = ? AND user_id = ? AND purpose = 'RESET_PASSWORD'
            ''',
            (tok_hash, user_row['id']),
        ).fetchone()
        if not tok or tok['used_at'] is not None:
            raise HTTPException(status_code=400, detail='Invalid or already used reset code.')
        if datetime.fromisoformat(tok['expires_at']) <= datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail='Reset code has expired. Please request a new one.')

        now = utc_now_iso()
        new_hash = hash_password(payload.newPassword)
        conn.execute('UPDATE verification_tokens SET used_at = ? WHERE token_hash = ?', (now, tok_hash))
        conn.execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', (new_hash, now, user_row['id']))
        # Revoke all active sessions so old stolen sessions are invalidated immediately
        conn.execute('DELETE FROM sessions WHERE user_id = ?', (user_row['id'],))
        conn.commit()
        return {'ok': True, 'message': 'Password reset successful. Please sign in with your new password.'}
    finally:
        conn.close()
