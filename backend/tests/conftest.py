import pytest
from fastapi.testclient import TestClient

from support.main import create_app


@pytest.fixture
def client(tmp_path):
    """The API over a fresh sample database of its own."""
    with TestClient(create_app(tmp_path / "support.db")) as test_client:
        yield test_client
