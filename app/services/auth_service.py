from datetime import datetime

from sqlalchemy.orm import Session

from app.core.exceptions import bad_request, conflict, not_found, unauthorized
from app.core.security import create_access_token, hash_password, verify_password
from app.models.config import LogEntry
from app.models.user import Person, TokenBlacklist, UserAccount
from app.schemas.auth import ChangePasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest
from app.config import settings


def register_user(db: Session, payload: RegisterRequest) -> UserAccount:
    existing = db.query(UserAccount).filter(UserAccount.username == payload.username).first()
    if existing:
        raise conflict(f"Username '{payload.username}' already exists")

    person = Person(
        full_name=payload.person.full_name,
        gender=payload.person.gender,
        age=payload.person.age,
        rank=payload.person.rank,
        insignia=payload.person.insignia,
    )
    db.add(person)
    db.flush()

    user = UserAccount(
        person_id=person.id,
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    _log(db, "INFO", "AuthService", f"User '{payload.username}' registered", user_id=user.id)
    return user


def login_user(db: Session, payload: LoginRequest):
    user = db.query(UserAccount).filter(UserAccount.username == payload.username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise unauthorized()
    if not user.is_active:
        raise bad_request("Account is inactive")

    token, jti, expires_at = create_access_token({"sub": str(user.id), "role": user.role})
    user.last_login_at = datetime.utcnow()
    db.commit()

    _log(db, "INFO", "AuthService", f"User '{user.username}' logged in", user_id=user.id)
    return token, jti, expires_at, user


def logout_user(db: Session, jti: str, expires_at: datetime, user_id: int) -> None:
    entry = TokenBlacklist(token_jti=jti, user_id=user_id, expires_at=expires_at)
    db.add(entry)
    db.commit()
    _log(db, "INFO", "AuthService", f"User {user_id} logged out", user_id=user_id)


def change_password(db: Session, user: UserAccount, payload: ChangePasswordRequest) -> None:
    if not verify_password(payload.current_password, user.password_hash):
        raise bad_request("Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    _log(db, "INFO", "AuthService", f"User '{user.username}' changed password", user_id=user.id)


def reset_password(db: Session, payload: ResetPasswordRequest) -> None:
    user = db.query(UserAccount).filter(UserAccount.username == payload.username).first()
    if not user:
        raise not_found("User")
    registered_name = (user.person.full_name if user.person else "").strip().lower()
    if registered_name != payload.full_name.strip().lower():
        raise bad_request("Thông tin xác minh không khớp với dữ liệu đã đăng ký")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    _log(db, "WARNING", "AuthService", f"Password reset for user '{user.username}'", user_id=user.id)


def _log(db: Session, level: str, source: str, message: str, user_id: int | None = None) -> None:
    entry = LogEntry(level=level, source=source, message=message, user_id=user_id, runtime_mode=settings.RUNTIME_MODE)
    db.add(entry)
    db.commit()
