import os
import hmac
import json
import time
import base64
import hashlib
import logging
from typing import Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Header, Depends
from pydantic import BaseModel

logger = logging.getLogger("web_app.auth")
router = APIRouter(prefix="/api/auth", tags=["Authentication & RBAC"])

JWT_SECRET = os.getenv("JWT_SECRET", "crypto-lakehouse-dev-jwt-secret-change-in-prod")
JWT_TTL_SECONDS = int(os.getenv("JWT_TTL_SECONDS", "86400"))

ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@lakehouse.local").lower()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")
USER_EMAIL = os.getenv("USER_EMAIL", "user@lakehouse.local").lower()
USER_PASSWORD = os.getenv("USER_PASSWORD", "user123")

# Comma-separated list of Google account emails granted Admin role
ADMIN_GOOGLE_EMAILS = {
    e.strip().lower()
    for e in os.getenv("ADMIN_GOOGLE_EMAILS", "ayush6342ily@gmail.com,singh.reyha@gmail.com").split(",")
    if e.strip()
}

GOOGLE_CLIENT_ID = os.getenv(
    "GOOGLE_CLIENT_ID",
    "166115441863-1m998i7uqdlvrgg5f314tkoo4glkqpbe.apps.googleusercontent.com",
)
COGNITO_DOMAIN = os.getenv("COGNITO_DOMAIN", "")
COGNITO_CLIENT_ID = os.getenv("COGNITO_CLIENT_ID", "")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("utf-8")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_jwt(payload: Dict[str, Any]) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    now = int(time.time())
    full_payload = {
        **payload,
        "iat": now,
        "exp": now + JWT_TTL_SECONDS,
    }
    segments = [
        _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8")),
        _b64url_encode(json.dumps(full_payload, separators=(",", ":")).encode("utf-8")),
    ]
    signing_input = ".".join(segments).encode("utf-8")
    sig = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{segments[0]}.{segments[1]}.{_b64url_encode(sig)}"


def decode_jwt(token: str) -> Dict[str, Any]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Invalid token format")
        signing_input = f"{parts[0]}.{parts[1]}".encode("utf-8")
        expected_sig = hmac.new(JWT_SECRET.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(parts[2])
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid token signature")
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            raise ValueError("Token expired")
        return payload
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Unauthorized: {e}")


def get_current_user(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.split(" ", 1)[1].strip()
    return decode_jwt(token)


def require_admin(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    return user


class LoginRequest(BaseModel):
    email: str
    password: str


class GoogleLoginRequest(BaseModel):
    id_token: str


@router.get("/config")
def get_auth_config():
    """Returns frontend-safe OAuth configuration for Google & AWS Cognito."""
    return {
        "google_client_id": GOOGLE_CLIENT_ID,
        "cognito_domain": COGNITO_DOMAIN,
        "cognito_client_id": COGNITO_CLIENT_ID,
        "google_enabled": bool(GOOGLE_CLIENT_ID),
        "cognito_enabled": bool(COGNITO_DOMAIN and COGNITO_CLIENT_ID),
    }


@router.post("/login")
def login(req: LoginRequest):
    email_norm = req.email.strip().lower()
    if email_norm == ADMIN_EMAIL and hmac.compare_digest(req.password, ADMIN_PASSWORD):
        user_info = {"email": email_norm, "name": "Lakehouse Admin", "role": "admin", "provider": "local"}
    elif email_norm == USER_EMAIL and hmac.compare_digest(req.password, USER_PASSWORD):
        user_info = {"email": email_norm, "name": "Market Analyst", "role": "user", "provider": "local"}
    else:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_jwt(user_info)
    return {"access_token": token, "token_type": "bearer", "user": user_info}


@router.post("/google")
def google_login(req: GoogleLoginRequest):
    """Verifies a Google Identity Services ID token and issues a role-scoped Lakehouse JWT."""
    if not req.id_token:
        raise HTTPException(status_code=400, detail="Missing Google id_token")

    try:
        import requests
        resp = requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": req.id_token},
            timeout=5,
        )
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid Google ID token")
        info = resp.json()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to verify Google token: {e}")

    if GOOGLE_CLIENT_ID and info.get("aud") != GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=401, detail="Google token audience mismatch")

    email = (info.get("email") or "").lower()
    if not email or info.get("email_verified") not in (True, "true"):
        raise HTTPException(status_code=401, detail="Verified Google email required")

    role = "admin" if email in ADMIN_GOOGLE_EMAILS else "user"
    user_info = {
        "email": email,
        "name": info.get("name") or email.split("@")[0],
        "picture": info.get("picture", ""),
        "role": role,
        "provider": "google",
    }
    token = create_jwt(user_info)
    return {"access_token": token, "token_type": "bearer", "user": user_info}


@router.get("/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": user}
