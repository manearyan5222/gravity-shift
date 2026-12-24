from contextlib import asynccontextmanager
import html
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import ALLOWED_ORIGINS, APP_ENV, PROJECT_ROOT, SECRET_CONFIGURED, SUPPORT_EMAIL, is_smtp_configured
from .db import run_migrations
from .routes_auth import router as auth_router
from .routes_profile import router as profile_router
from .multiplayer import router as multiplayer_router, ws_router as multiplayer_ws_router
from .controller_ws import router as controller_router, ws_router as controller_ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    run_migrations()
    if not SECRET_CONFIGURED:
        print('[WARN] GS_SECRET_KEY not set in .env — using ephemeral runtime key for this session.')
    if not is_smtp_configured():
        print(f'[INFO] SMTP not configured ({APP_ENV} mode) — verification/reset emails logged locally.')
    yield


app = FastAPI(title='GRAVITY SHIFT Server', lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allow_headers=['*'],
)


@app.middleware('http')
async def add_security_and_cache_headers(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path.endswith(('.js', '.css', '.html')) or path == '/':
        response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Permissions-Policy'] = 'geolocation=(), microphone=(), camera=(), usb=()'
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://accounts.google.com; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob: https://*.googleusercontent.com; "
        "connect-src 'self' ws: wss: https://accounts.google.com https://oauth2.googleapis.com; "
        "frame-src https://accounts.google.com; "
        "object-src 'none'; "
        "base-uri 'self'; "
        "frame-ancestors 'none'"
    )
    if APP_ENV == 'production' and request.url.scheme == 'https':
        response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    return response


@app.get('/api/health')
def health():
    return {
        'status': 'ok',
        'env': APP_ENV,
        'smtpConfigured': is_smtp_configured(),
    }


app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(multiplayer_router)
app.include_router(multiplayer_ws_router)
app.include_router(controller_router)
app.include_router(controller_ws_router)


@app.get('/controller')
def serve_controller_page():
    return FileResponse(PROJECT_ROOT / 'controller.html', media_type='text/html')


@app.get('/privacy', response_class=HTMLResponse)
def serve_privacy_policy():
    safe_email = html.escape(SUPPORT_EMAIL, quote=True)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gravity Shift — Privacy Policy</title>
<style>body{{font-family:system-ui,Segoe UI,sans-serif;background:#030712;color:#e2e8f0;max-width:760px;margin:0 auto;padding:32px 20px;line-height:1.6}}h1,h2{{color:#38bdf8}}a{{color:#7dd3fc}}.card{{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:18px;margin:14px 0}}</style></head>
<body><h1>Gravity Shift — Privacy Policy</h1><p>Last updated: December 2026 • Developer: Aryan Mane</p>
<div class="card"><h2>What We Collect</h2><ul>
<li><strong>Offline Mode:</strong> Your pilot name, customization, and best scores stay locally on your device only.</li>
<li><strong>Optional Online Accounts / Google Sign-In:</strong> Email address, username/callsign, encrypted password hash (for email accounts), and game progress/multiplayer race records.</li>
<li><strong>Multiplayer Gameplay:</strong> Temporary in-memory position, orientation, and match results during live races.</li></ul></div>
<div class="card"><h2>How We Use &amp; Protect Data</h2><p>Data is used solely to save progress, authenticate your account, and run online races. Passwords are salted and hashed; production traffic uses HTTPS. We do not sell your personal data.</p></div>
<div class="card"><h2>Account &amp; Data Deletion</h2><p>Delete your account directly inside the game (<strong>Account &amp; Profile → Delete Account</strong>) or via our <a href="/delete-account">Account Deletion page</a>. Contact: <a href="mailto:{safe_email}">{safe_email}</a>.</p></div>
<p><a href="/">← Back to Gravity Shift</a></p></body></html>"""


@app.get('/delete-account', response_class=HTMLResponse)
def serve_delete_account_page():
    safe_email = html.escape(SUPPORT_EMAIL, quote=True)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gravity Shift — Delete Account</title>
<style>body{{font-family:system-ui,Segoe UI,sans-serif;background:#030712;color:#e2e8f0;max-width:680px;margin:0 auto;padding:32px 20px;line-height:1.6}}h1,h2{{color:#f87171}}a{{color:#7dd3fc}}button{{background:#b91c1c;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer}}.card{{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:18px;margin:14px 0}}</style></head>
<body><h1>Gravity Shift — Account &amp; Data Deletion</h1>
<div class="card"><h2>In-App Deletion (Recommended)</h2><p>Open Gravity Shift → <strong>Account &amp; Profile</strong> → <strong>Delete Account</strong>. This immediately deletes your profile, sessions, tokens, and saved game records.</p></div>
<div class="card"><h2>Delete Signed-In Web Session Now</h2><p id="status">If you are signed in on this browser, click below to permanently delete your account.</p>
<button id="del">Permanently Delete My Account</button></div>
<p>Need manual help? Email <a href="mailto:{safe_email}">{safe_email}</a>. <a href="/">← Back to Game</a></p>
<script>document.getElementById('del').onclick=async()=>{{if(!confirm('Delete account permanently?'))return;const r=await fetch('/api/auth/account',{{method:'DELETE',credentials:'same-origin'}});const d=await r.json().catch(()=>({{}}));document.getElementById('status').textContent=r.ok?(d.message||'Deleted.'):(d.detail||'Sign in first or email support.');}};</script></body></html>"""


@app.get('/')
def serve_root():
    return FileResponse(PROJECT_ROOT / 'index.html', media_type='text/html')


@app.get('/index.html')
def serve_index():
    return FileResponse(PROJECT_ROOT / 'index.html', media_type='text/html')


@app.get('/manifest.webmanifest')
def serve_manifest():
    return FileResponse(PROJECT_ROOT / 'manifest.webmanifest', media_type='application/manifest+json')


@app.get('/service-worker.js')
def serve_service_worker():
    return FileResponse(PROJECT_ROOT / 'service-worker.js', media_type='application/javascript')


@app.get('/gravity-shift.apk')
def serve_apk():
    apk = PROJECT_ROOT / 'gravity-shift.apk'
    if not apk.exists():
        return JSONResponse({'detail': 'APK not built'}, status_code=404)
    return FileResponse(apk, media_type='application/vnd.android.package-archive', filename='gravity-shift.apk')


# Static frontend asset directories
for folder in ('src', 'styles', 'assets', 'vendor'):
    dir_path = PROJECT_ROOT / folder
    if dir_path.exists():
        app.mount(f'/{folder}', StaticFiles(directory=str(dir_path)), name=folder)
