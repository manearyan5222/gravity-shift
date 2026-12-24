import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = PROJECT_ROOT / '.env'
if ENV_PATH.exists():
    load_dotenv(ENV_PATH, override=False)

APP_ENV = os.getenv('APP_ENV', 'development').strip().lower()
GS_HOST = os.getenv('GS_HOST', '127.0.0.1').strip()
GS_PORT = int(os.getenv('GS_PORT', '8080'))

_raw_db = os.getenv('GS_DB_PATH', './data/gravity_shift.db').strip()
DB_PATH = Path(_raw_db) if Path(_raw_db).is_absolute() else (PROJECT_ROOT / _raw_db).resolve()

_raw_secret = os.getenv('GS_SECRET_KEY', '').strip()
if not _raw_secret or _raw_secret == 'replace-with-a-64-char-random-hex-secret':
    # Ephemeral runtime key when GS_SECRET_KEY is unset; never commit real keys to source
    GS_SECRET_KEY = secrets.token_hex(32)
    SECRET_CONFIGURED = False
else:
    GS_SECRET_KEY = _raw_secret
    SECRET_CONFIGURED = True

_raw_origins = os.getenv(
    'GS_ALLOWED_ORIGINS',
    'http://127.0.0.1:8080,http://localhost:8080,https://gravityshift.local',
)
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(',') if o.strip()]

SESSION_TTL_HOURS = max(1, int(os.getenv('GS_SESSION_TTL_HOURS', '720')))
RESET_TTL_MINUTES = max(5, int(os.getenv('GS_RESET_TTL_MINUTES', '20')))

SMTP_HOST = os.getenv('SMTP_HOST', '').strip()
SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
SMTP_USER = os.getenv('SMTP_USER', '').strip()
SMTP_PASS = os.getenv('SMTP_PASS', '').strip()
SMTP_FROM = os.getenv('SMTP_FROM', 'noreply@gravityshift.example.com').strip()
SMTP_USE_TLS = os.getenv('SMTP_USE_TLS', 'true').strip().lower() != 'false'

DEV_MAIL_LOG_PATH = PROJECT_ROOT / 'data' / 'dev_mail_outbox.log'

# Google Sign-In OAuth client IDs (public identifiers; NEVER store client secrets here)
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID', '').strip()
GOOGLE_ANDROID_CLIENT_ID = os.getenv('GOOGLE_ANDROID_CLIENT_ID', '').strip()

# Public Play Store compliance metadata
PUBLIC_APP_URL = os.getenv('PUBLIC_APP_URL', '').strip().rstrip('/')
SUPPORT_EMAIL = os.getenv('SUPPORT_EMAIL', 'support@gravityshift.example.com').strip()


def get_google_client_ids() -> list[str]:
    ids = []
    for cid in (GOOGLE_CLIENT_ID, GOOGLE_ANDROID_CLIENT_ID):
        if cid and not cid.startswith('replace-with-') and cid not in ids:
            ids.append(cid)
    return ids


def is_google_configured() -> bool:
    return bool(get_google_client_ids())


def is_smtp_configured() -> bool:
    return bool(SMTP_HOST and SMTP_USER and SMTP_PASS)


def is_dev_mode() -> bool:
    return APP_ENV == 'development'
