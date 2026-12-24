import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path

from .config import DB_PATH

MIGRATIONS_DIR = Path(__file__).resolve().parent / 'migrations'
_db_lock = threading.Lock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON;')
    conn.execute('PRAGMA journal_mode = WAL;')
    return conn


def run_migrations() -> None:
    with _db_lock:
        conn = get_connection()
        try:
            conn.execute(
                '''
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    id TEXT PRIMARY KEY,
                    applied_at TEXT NOT NULL
                )
                '''
            )
            applied = {
                row['id']
                for row in conn.execute('SELECT id FROM schema_migrations').fetchall()
            }
            for sql_file in sorted(MIGRATIONS_DIR.glob('*.sql')):
                mig_id = sql_file.name
                if mig_id in applied:
                    continue
                sql = sql_file.read_text(encoding='utf-8')
                conn.executescript(sql)
                conn.execute(
                    'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)',
                    (mig_id, utc_now_iso()),
                )
                conn.commit()
        finally:
            conn.close()
