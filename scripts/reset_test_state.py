"""
TEST-ONLY helper: clears the local SQLite database and dev email log,
then re-applies migrations for a clean test baseline.
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.config import APP_ENV, DB_PATH, DEV_MAIL_LOG_PATH
from backend.db import run_migrations


def main():
    parser = argparse.ArgumentParser(description='Reset local GRAVITY SHIFT test database and dev mail log.')
    parser.add_argument('--force', action='store_true', help='Allow reset even if APP_ENV != development.')
    args = parser.parse_args()

    if APP_ENV != 'development' and not args.force:
        print(f'Refusing to wipe database because APP_ENV={APP_ENV!r}. Pass --force if intentional.')
        sys.exit(1)

    removed = []
    for path in [DB_PATH, Path(f'{DB_PATH}-wal'), Path(f'{DB_PATH}-shm'), DEV_MAIL_LOG_PATH]:
        if path.exists():
            path.unlink()
            removed.append(path.name)

    run_migrations()
    print(f'Reset complete (removed: {removed or ["none"]}). Fresh schema initialized at {DB_PATH}.')


if __name__ == '__main__':
    main()
