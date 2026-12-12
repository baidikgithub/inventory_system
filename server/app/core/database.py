import ssl
from collections.abc import Generator, Iterator
from contextlib import contextmanager

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL, Engine, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def _prepare_postgres(url: URL, kwargs: dict) -> URL:
    """Accept connection strings exactly as hosted providers (e.g. Neon) give them.

    - `postgresql://` / `postgres://` use the pure-Python pg8000 driver (psycopg's compiled driver
      is blocked by Windows Application Control on this machine).
    - pg8000 does not understand libpq's `sslmode` / `channel_binding` URL options, so they are
      turned into an SSL context instead (certificate and hostname are verified).
    """
    if url.drivername in ("postgresql", "postgres"):
        url = url.set(drivername="postgresql+pg8000")
    if url.drivername != "postgresql+pg8000":
        return url
    query = dict(url.query)
    sslmode = query.pop("sslmode", None)
    query.pop("channel_binding", None)  # pg8000 uses channel binding automatically over SSL
    url = url.set(query=query)
    if sslmode and sslmode != "disable":
        kwargs.setdefault("connect_args", {}).setdefault("ssl_context", ssl.create_default_context())
    # Serverless databases (Neon) suspend when idle and drop connections: test before use.
    kwargs.setdefault("pool_pre_ping", True)
    kwargs.setdefault("pool_recycle", 300)
    return url


def build_engine(url: str, **kwargs) -> Engine:
    if url.startswith("postgres"):
        url = _prepare_postgres(make_url(url), kwargs)  # type: ignore[assignment]
    if str(url).startswith("sqlite"):
        kwargs.setdefault("connect_args", {"check_same_thread": False})
    engine = create_engine(url, **kwargs)

    if str(url).startswith("sqlite"):
        # SQLite does not enforce foreign keys unless asked to, per connection.
        @event.listens_for(engine, "connect")
        def _enable_sqlite_fk(dbapi_connection, _record):  # pragma: no cover - trivial
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


engine = build_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def unit_of_work(db: Session) -> Iterator[Session]:
    """Commit everything done inside the block as one DB transaction, or roll it all back."""
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise


def init_db(bind: Engine | None = None) -> None:
    # Import models so they register with Base.metadata before create_all.
    from app import models  # noqa: F401

    from app.core import migrations

    target = bind or engine
    Base.metadata.create_all(bind=target)
    migrations.upgrade(target)
