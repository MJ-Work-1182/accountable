from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from accountable import db
from accountable.cli import fill
from accountable.routes import activities, contacts, dashboard, deals, meta, organizations, pipeline
from accountable.schemas.common import http_error_handler, unexpected_error_handler, validation_error_handler

BODY_METHODS = {"POST", "PUT", "PATCH"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # A brand-new database is created and filled with sample data. An existing one,
    # even an empty one, is opened as it is (M1).
    app.state.engine = db.open_database(db.database_path(), fill)
    yield
    app.state.engine.dispose()


app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

# There's no sign-in, so the app relies on being reachable only from this computer.
# No CORS middleware is added on purpose: other websites get no cross-origin access.


@app.middleware("http")
async def json_only(request: Request, call_next):
    """Bodies must be JSON, which a plain HTML form on another site can't send."""
    if request.method in BODY_METHODS:
        content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if content_type != "application/json":
            return JSONResponse(status_code=415, content={"detail": "Send the details as JSON."})
    return await call_next(request)


# Added last, so it runs first: a request naming any other host is refused before anything else.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])

app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(HTTPException, http_error_handler)
app.add_exception_handler(Exception, unexpected_error_handler)

# Every route sits under one router, so sign-in can later be one check in one place.
api = APIRouter(prefix="/api")
for area in (meta, organizations, contacts, deals, pipeline, activities, dashboard):
    api.include_router(area.router)
app.include_router(api)
