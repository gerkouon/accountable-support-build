from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Connection


def _connection(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.connect() as connection:
        yield connection


# A route's database connection. Call connection.commit() after writing.
# scope="function" closes it before the response is sent.
Db = Annotated[Connection, Depends(_connection, scope="function")]
