import os
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt as pyjwt
from jwt import PyJWKClient

security = HTTPBearer()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
JWKS_URL = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"

_jwks_client = PyJWKClient(JWKS_URL, cache_keys=True)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> dict:
    token = credentials.credentials
    try:
        signing_key = _jwks_client.get_signing_key_from_jwt(token)
        payload = pyjwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256", "HS256"],
            audience="authenticated",
        )
        return payload
    except pyjwt.ExpiredSignatureError:
        import time
        unverified = pyjwt.decode(token, options={"verify_signature": False, "verify_exp": False})
        exp = unverified.get("exp", 0)
        now = int(time.time())
        print(f"[AUTH] expired — exp={exp} now={now} diff={exp - now}s")
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        print(f"[AUTH] fail: {type(e).__name__}: {e}")
        raise HTTPException(status_code=401, detail="Invalid token")
