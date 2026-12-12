"""Password hashing and session tokens, using only the standard library.

scrypt (memory-hard, from OpenSSL via hashlib) is used instead of bcrypt/argon2 because those need
compiled extensions, which Windows Application Control blocks on this machine.
"""

import hashlib
import hmac
import secrets

# ~16 MiB of memory and a few tens of milliseconds per hash: slow for attackers, fine for sign-in.
_N, _R, _P, _DKLEN = 2**14, 8, 1, 32


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=_DKLEN)
    return f"scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt_hex, digest_hex = stored.split("$")
        if algo != "scrypt":
            return False
        digest = hashlib.scrypt(
            password.encode(), salt=bytes.fromhex(salt_hex), n=int(n), r=int(r), p=int(p),
            dklen=len(digest_hex) // 2,
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(digest.hex(), digest_hex)


# Verified against when the email is unknown, so a wrong email takes as long as a wrong password
# (response time does not reveal which emails have accounts).
DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(16))


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def token_digest(token: str) -> str:
    """Only this hash is stored, so a leaked sessions table cannot be used to sign in."""
    return hashlib.sha256(token.encode()).hexdigest()
