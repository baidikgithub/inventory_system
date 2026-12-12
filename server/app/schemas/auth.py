from datetime import datetime

from pydantic import EmailStr, Field, field_validator

from app.models import UserRole
from app.schemas.common import Schema


def _normalise_email(v: str) -> str:
    return v.strip().lower()


class SignUpIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    _email = field_validator("email", mode="after")(_normalise_email)

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str) -> str:
        if v.strip() != v:
            raise ValueError("Password cannot start or end with a space")
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number")
        return v


class SignInIn(Schema):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    _email = field_validator("email", mode="after")(_normalise_email)


class UserRead(Schema):
    id: int
    name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime


class SignUpResult(UserRead):
    """`signed_in` is false when the account must first be approved by a manager."""

    signed_in: bool


class UserUpdate(Schema):
    role: UserRole | None = None
    is_active: bool | None = None
