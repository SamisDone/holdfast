import pytest
from django.test import Client

from config.login_limit import MAX_FAILURES
from orders.models import User

PASSWORD = "correct-horse-battery"
LOGIN_URLS = ["/api/login/", "/admin/login/"]


@pytest.fixture
def staff(db):
    return User.objects.create_superuser("staff", password=PASSWORD, role=User.Role.STAFF)


def log_in(url, password=PASSWORD, address="203.0.113.7"):
    data = {"username": "staff", "password": password}
    return Client().post(url, data, headers={"X-Forwarded-For": address})


def fail(times, url="/api/login/", **kwargs):
    for _ in range(times):
        assert log_in(url, password="wrong", **kwargs).status_code != 429


@pytest.mark.parametrize("url", LOGIN_URLS)
def test_too_many_failures_block_even_the_right_password(staff, url):
    fail(MAX_FAILURES, url)

    assert log_in(url).status_code == 429


def test_failures_on_one_login_count_for_the_other(staff):
    fail(MAX_FAILURES, "/api/login/")

    assert log_in("/admin/login/").status_code == 429


@pytest.mark.parametrize("url", LOGIN_URLS)
def test_successful_logins_are_not_counted(staff, url):
    fail(MAX_FAILURES - 1, url)

    for _ in range(3):
        assert log_in(url).status_code in [200, 302]


def test_another_address_can_still_log_in(staff):
    fail(MAX_FAILURES)

    assert log_in("/api/login/", address="203.0.113.8").status_code == 200


def test_addresses_in_one_ipv6_network_share_the_limit(staff):
    # One customer usually gets a whole /64, so a new address costs an attacker nothing.
    fail(MAX_FAILURES, address="2001:db8:1:2::1")

    assert log_in("/api/login/", address="2001:db8:1:2:ffff::9").status_code == 429
    assert log_in("/api/login/", address="2001:db8:1:3::1").status_code == 200


def test_only_the_address_added_by_our_proxy_counts(staff):
    fail(MAX_FAILURES)

    assert log_in("/api/login/", address="198.51.100.1, 203.0.113.7").status_code == 429


def test_the_login_page_itself_stays_open(staff):
    fail(MAX_FAILURES)

    response = Client().get("/admin/login/", headers={"X-Forwarded-For": "203.0.113.7"})
    assert response.status_code == 200
