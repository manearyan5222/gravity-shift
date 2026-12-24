import smtplib
from email.message import EmailMessage
from datetime import datetime, timezone

from .config import (
    DEV_MAIL_LOG_PATH,
    SMTP_FROM,
    SMTP_HOST,
    SMTP_PASS,
    SMTP_PORT,
    SMTP_USE_TLS,
    SMTP_USER,
    is_dev_mode,
    is_smtp_configured,
)


def send_auth_email(to_email: str, subject: str, body: str) -> dict:
    """
    Sends email via configured SMTP provider, or logs to local dev outbox when SMTP is unset.
    Catches transport errors cleanly so callers get explicit delivery status instead of 500 crashes.
    """
    if is_smtp_configured():
        try:
            msg = EmailMessage()
            msg['Subject'] = subject
            msg['From'] = SMTP_FROM
            msg['To'] = to_email
            msg.set_content(body)
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as smtp:
                if SMTP_USE_TLS:
                    smtp.starttls()
                smtp.login(SMTP_USER, SMTP_PASS)
                smtp.send_message(msg)
            return {'delivery': 'smtp', 'sent': True, 'error': None}
        except Exception as exc:
            return {'delivery': 'failed', 'sent': False, 'error': str(exc)}

    DEV_MAIL_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    entry = (
        f'[{datetime.now(timezone.utc).isoformat()}] TO={to_email} | SUBJECT={subject}\n'
        f'{body}\n'
        + ('-' * 60)
        + '\n'
    )
    with DEV_MAIL_LOG_PATH.open('a', encoding='utf-8') as f:
        f.write(entry)

    return {
        'delivery': 'dev_outbox' if is_dev_mode() else 'unconfigured',
        'sent': False,
        'error': None if is_dev_mode() else 'SMTP is not configured on the server.',
    }
