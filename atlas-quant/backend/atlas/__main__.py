"""python -m atlas  → arranca la plataforma en http://127.0.0.1:8000"""
import logging
import os
import socket
import threading
import time
import webbrowser

import uvicorn


def _open_browser(port: int) -> None:
    """Abre el navegador cuando el servidor ya responde (lo usan los iniciadores de escritorio)."""
    for _ in range(240):
        try:
            socket.create_connection(("127.0.0.1", port), 1).close()
        except OSError:
            time.sleep(.5)
        else:
            webbrowser.open(f"http://127.0.0.1:{port}")
            return


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    for n in ("httpx", "httpx2"):
        logging.getLogger(n).setLevel(logging.WARNING)  # sus líneas incluyen la URL completa
    if os.environ.get("ATLAS_OPEN") == "1":
        threading.Thread(target=_open_browser, args=(int(os.environ.get("ATLAS_PORT", "8000")),), daemon=True).start()
    uvicorn.run("atlas.api.app:app", host=os.environ.get("ATLAS_HOST", "127.0.0.1"), port=int(os.environ.get("ATLAS_PORT") or os.environ.get("PORT") or "8000"), proxy_headers=False, access_log=False)
