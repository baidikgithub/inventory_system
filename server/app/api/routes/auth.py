from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.api.deps import CurrentUser, DbSession, session_token
from app.core.config import get_settings
from app.schemas.auth import SignInIn, SignUpIn, SignUpResult, UserRead
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str) -> None:
    s = get_settings()
    response.set_cookie(
        s.session_cookie_name,
        token,
        max_age=s.session_days * 24 * 3600,
        httponly=True,  # not readable from JavaScript
        samesite="lax",  # not sent on cross-site POSTs (CSRF protection)
        secure=s.cookie_secure,
        path="/",
    )


@router.post("/signup", response_model=SignUpResult, status_code=status.HTTP_201_CREATED)
def sign_up(data: SignUpIn, db: DbSession, response: Response):
    """Create an account. The first account becomes the manager and is signed in; later accounts
    are staff and wait for a manager's approval (`signed_in: false`)."""
    user, token = auth_service.sign_up(db, data)
    if token:
        _set_session_cookie(response, token)
    return SignUpResult(**UserRead.model_validate(user).model_dump(), signed_in=token is not None)


@router.post("/signin", response_model=UserRead)
def sign_in(data: SignInIn, db: DbSession, response: Response):
    user, token = auth_service.sign_in(db, data)
    _set_session_cookie(response, token)
    return user


@router.post("/signout", status_code=status.HTTP_204_NO_CONTENT)
def sign_out(db: DbSession, token: Annotated[str | None, Depends(session_token)]):
    auth_service.sign_out(db, token)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(get_settings().session_cookie_name, path="/")
    return response


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser):
    return user
