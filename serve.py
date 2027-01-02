import os
import threading
import time
import urllib.request
import webbrowser
import uvicorn

from backend.config import GS_HOST, GS_PORT


def _open_browser_when_ready(url: str) -> None:
    for _ in range(30):
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{GS_PORT}/api/health', timeout=1) as resp:
                if resp.status == 200:
                    webbrowser.open(url)
                    return
        except Exception:
            time.sleep(0.2)


if __name__ == '__main__':
    local_host = '127.0.0.1' if GS_HOST in ('0.0.0.0', '::', '') else GS_HOST
    local_url = f'http://{local_host}:{GS_PORT}/index.html'
    print(f'Serving GRAVITY SHIFT (Game + Auth + Multiplayer)')
    print(f'  PC (Local): {local_url}')
    if os.environ.get('NO_OPEN') != '1':
        threading.Thread(target=_open_browser_when_ready, args=(local_url,), daemon=True).start()
    uvicorn.run(
        'backend.app:app',
        host=GS_HOST,
        port=GS_PORT,
        log_level='warning',
    )
