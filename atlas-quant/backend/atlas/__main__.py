"""python -m atlas  → arranca la plataforma en http://127.0.0.1:8000"""
import logging
import os

import uvicorn

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    for n in ("httpx", "httpx2"):
        logging.getLogger(n).setLevel(logging.WARNING)  # sus líneas incluyen la URL completa
    uvicorn.run("atlas.api.app:app", host=os.environ.get("ATLAS_HOST", "127.0.0.1"), port=int(os.environ.get("ATLAS_PORT", "8000")), proxy_headers=False, access_log=False)
