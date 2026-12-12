"""Case-insensitive "contains" search that treats user input literally."""

from sqlalchemy import func
from sqlalchemy.sql.elements import ColumnElement


def contains_ci(column, text: str) -> ColumnElement[bool]:
    # autoescape: "%" and "_" typed by the user match themselves, not "anything".
    return func.lower(column).contains(text.lower(), autoescape=True)
