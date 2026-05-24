from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.core.exceptions import forbidden, unauthorized
from app.core.security import decode_token
from app.database import get_db
from app.models.user import TokenBlacklist, UserAccount

bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> UserAccount:
    token = credentials.credentials
    try:
        payload = decode_token(token)
        jti: str = payload.get("jti")
        user_id: int = payload.get("sub")
        if not jti or not user_id:
            raise unauthorized()
    except JWTError:
        raise unauthorized()

    revoked = db.query(TokenBlacklist).filter(TokenBlacklist.token_jti == jti).first()
    if revoked:
        raise unauthorized()

    user = db.query(UserAccount).filter(UserAccount.id == int(user_id), UserAccount.is_active == True).first()
    if not user:
        raise unauthorized()
    return user


def require_admin(current_user: UserAccount = Depends(get_current_user)) -> UserAccount:
    if current_user.role != "admin":
        raise forbidden()
    return current_user
