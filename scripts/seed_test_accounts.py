"""
TEST-ONLY helper (APP_ENV=development only): creates 4 verified local pilot accounts
so an independent tester can immediately launch 4 separate browser windows/profiles
and run a full 4-player multiplayer race without configuring SMTP.

Never run in production!
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.config import APP_ENV
from backend.db import get_connection, run_migrations, utc_now_iso
from backend.security import hash_password

TEST_PILOTS = [
    ('pilot1_test@example.com', 'pilot1_test', 'TestPilot1!', '#e2e8f0', 'CYAN_CHROME', '#38bdf8'),
    ('pilot2_test@example.com', 'pilot2_test', 'TestPilot1!', '#1d4ed8', 'GOLD_MIRROR', '#facc15'),
    ('pilot3_test@example.com', 'pilot3_test', 'TestPilot1!', '#b91c1c', 'EMERALD_HUD', '#34d399'),
    ('pilot4_test@example.com', 'pilot4_test', 'TestPilot1!', '#047857', 'AMETHYST_PRISM', '#e879f9'),
]


def main():
    if APP_ENV != 'development':
        print(f'Refusing to seed test accounts when APP_ENV={APP_ENV!r}.')
        sys.exit(1)

    run_migrations()
    conn = get_connection()
    now = utc_now_iso()
    try:
        for email, username, pw, suit, visor, trim in TEST_PILOTS:
            existing = conn.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
            pw_hash = hash_password(pw)
            if existing:
                uid = existing['id']
                conn.execute(
                    'UPDATE users SET password_hash = ?, email_verified = 1, updated_at = ? WHERE id = ?',
                    (pw_hash, now, uid),
                )
            else:
                cur = conn.execute(
                    'INSERT INTO users (email, username, password_hash, email_verified, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
                    (email, username, pw_hash, now, now),
                )
                uid = cur.lastrowid

            conn.execute(
                '''
                INSERT INTO player_profiles (user_id, explorer_name, suit_color, visor_finish, trim_color, settings_json, updated_at)
                VALUES (?, ?, ?, ?, ?, '{}', ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    explorer_name = excluded.explorer_name,
                    suit_color = excluded.suit_color,
                    visor_finish = excluded.visor_finish,
                    trim_color = excluded.trim_color,
                    updated_at = excluded.updated_at
                ''',
                (uid, username, suit, visor, trim, now),
            )
        conn.commit()
    finally:
        conn.close()

    print('TEST-ONLY accounts ready (APP_ENV=development):')
    for email, username, pw, *_ in TEST_PILOTS:
        print(f'  - {username} ({email}) / password: {pw}')


if __name__ == '__main__':
    main()
