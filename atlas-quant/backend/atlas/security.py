"""Contraseñas, sesiones, cifrado de claves de API, auditoría encadenada y límites de solicitudes."""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets as pysecrets
import threading
import time
from collections import defaultdict, deque

import sqlalchemy as sa
from cryptography.fernet import Fernet, InvalidToken

from . import config, db

ROLES = {"viewer": 0, "analyst": 1, "owner": 2}
_N, _R, _P = 2**15, 8, 1


def hash_password(pw: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(pw.encode(), salt=salt, n=_N, r=_R, p=_P, maxmem=128 * _N * _R * 2)
    return f"scrypt${_N}${_R}${_P}${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(pw: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, dk = stored.split("$")
        n, r, p = int(n), int(r), int(p)
        got = hashlib.scrypt(pw.encode(), salt=base64.b64decode(salt), n=n, r=r, p=p, maxmem=128 * n * r * 2)
        return hmac.compare_digest(got, base64.b64decode(dk))
    except (ValueError, TypeError):
        return False


_DUMMY = None


def dummy_verify(pw: str) -> None:
    """Gasta el mismo tiempo cuando el usuario no existe, para no revelar qué correos están registrados."""
    global _DUMMY
    _DUMMY = _DUMMY or hash_password("x")
    verify_password(pw, _DUMMY)


def _th(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(user_id: str, ip: str, ua: str) -> str:
    token = pysecrets.token_urlsafe(32)
    now = time.time()
    db.run(db.sessions.delete().where(db.sessions.c.expires_at < now))
    db.run(db.sessions.insert().values(
        token_hash=_th(token), user_id=user_id, created_at=now,
        expires_at=now + config.SESSION_HOURS * 3600, ip=ip, user_agent=ua[:300]))
    return token


def session_user(token: str | None) -> dict | None:
    if not token:
        return None
    s, u = db.sessions, db.users
    return db.one(sa.select(u.c.id, u.c.email, u.c.name, u.c.role).join(s, s.c.user_id == u.c.id)
                  .where(s.c.token_hash == _th(token), s.c.expires_at > time.time(), u.c.active.is_(True)))


def end_session(token: str) -> None:
    db.run(db.sessions.delete().where(db.sessions.c.token_hash == _th(token)))


# --- Cifrado de credenciales de proveedores -------------------------------------------------
def _fernet() -> Fernet:
    key = os.environ.get("ATLAS_MASTER_KEY")
    if not key:
        path = config.DATA_DIR / "master.key"
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            os.write(fd, Fernet.generate_key())
            os.close(fd)
        key = path.read_text().strip()
    try:
        return Fernet(key)
    except ValueError:  # clave aleatoria generada por el alojamiento, con otro formato
        if len(key) < 32:
            raise ValueError("ATLAS_MASTER_KEY debe tener 32 caracteres o más.") from None
        return Fernet(base64.urlsafe_b64encode(hashlib.sha256(key.encode()).digest()))


def put_secret(name: str, value: str) -> None:
    db.upsert(db.secrets, [{"name": name, "ciphertext": _fernet().encrypt(value.encode()).decode(),
                            "updated_at": time.time()}])


def get_secret(name: str) -> str | None:
    """La base cifrada tiene prioridad; si no hay, la variable de entorno del mismo nombre."""
    r = db.one(sa.select(db.secrets.c.ciphertext).where(db.secrets.c.name == name))
    if r:
        try:
            return _fernet().decrypt(r["ciphertext"].encode()).decode()
        except InvalidToken as e:
            raise RuntimeError(f"No se puede descifrar {name}: la clave maestra cambió.") from e
    return os.environ.get(name) or None


def delete_secret(name: str) -> None:
    db.run(db.secrets.delete().where(db.secrets.c.name == name))


# --- Auditoría: cada registro incluye el hash del anterior, así un borrado se nota ------------
_audit_lock = threading.Lock()


def audit(action: str, detail: dict | None = None, user_id: str | None = None, ip: str | None = None) -> None:
    with _audit_lock, db.tx() as cx:
        prev = cx.execute(sa.select(db.audit.c.hash).order_by(db.audit.c.seq.desc()).limit(1)).scalar() or "0" * 64
        ts = time.time()
        h = hashlib.sha256(f"{prev}|{ts!r}|{user_id}|{action}|{db.dumps(detail or {})}".encode()).hexdigest()
        cx.execute(db.audit.insert().values(ts=ts, user_id=user_id, action=action, detail=detail or {}, ip=ip,
                                            prev_hash=prev, hash=h))


def verify_audit() -> dict:
    prev, n = "0" * 64, 0
    for r in db.rows(sa.select(db.audit).order_by(db.audit.c.seq)):
        h = hashlib.sha256(
            f"{prev}|{r['ts']!r}|{r['user_id']}|{r['action']}|{db.dumps(r['detail'])}".encode()).hexdigest()
        if r["prev_hash"] != prev or r["hash"] != h:
            return {"ok": False, "records": n, "broken_at": r["seq"]}
        prev, n = h, n + 1
    return {"ok": True, "records": n}


class RateLimiter:
    def __init__(self) -> None:
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def allow(self, key: str, limit: int, window: float) -> bool:
        now = time.monotonic()
        with self.lock:
            q = self.hits[key]
            while q and q[0] < now - window:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            if len(self.hits) > 5000:
                for k in [k for k, v in self.hits.items() if not v or v[-1] < now - 3600]:
                    del self.hits[k]
            return True


limiter = RateLimiter()
