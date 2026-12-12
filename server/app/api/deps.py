from typing import Annotated

from fastapi import Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import UnauthorizedError
from app.models import User
from app.schemas.common import PageParams
from app.services import auth_service

DbSession = Annotated[Session, Depends(get_db)]


def session_token(request: Request) -> str | None:
    return request.cookies.get(get_settings().session_cookie_name)


def require_user(db: DbSession, token: Annotated[str | None, Depends(session_token)]) -> User:
    user = auth_service.user_for_token(db, token)
    if user is None:
        raise UnauthorizedError("Please sign in to continue")
    return user


CurrentUser = Annotated[User, Depends(require_user)]


def page_params(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PageParams:
    return PageParams(page=page, page_size=page_size)


Paging = Annotated[PageParams, Depends(page_params)]

# Shared error documentation for OpenAPI.
ERRORS = {
    404: {"description": "Not found"},
    409: {"description": "Conflict (duplicate, in use, or insufficient stock)"},
    422: {"description": "Validation error"},
}
