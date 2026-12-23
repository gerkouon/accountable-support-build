import importlib
import pkgutil
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from support import routes
from support.db import make_engine
from support.seed import seed_if_empty


def create_app(db_path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.engine = make_engine(db_path)
        seed_if_empty(app.state.engine)
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    # Every module in support/routes with a `router` is served, so a new feature
    # adds a file there and doesn't need to edit this one.
    for module in pkgutil.iter_modules(routes.__path__):
        router = importlib.import_module(f"support.routes.{module.name}").router
        app.include_router(router, prefix="/api")
    return app


app = create_app()
