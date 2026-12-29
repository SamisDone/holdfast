from django.db import connection


def test_health_check_asks_the_database(client, db, django_assert_num_queries):
    with django_assert_num_queries(1):
        response = client.get("/health/")

    assert response.status_code == 200


def test_health_check_fails_without_a_database(client, db, monkeypatch):
    def fail():
        raise ConnectionError("database is down")

    client.raise_request_exception = False
    with monkeypatch.context() as broken_database:
        broken_database.setattr(connection, "cursor", fail)
        assert client.get("/health/").status_code == 500
