from datetime import timedelta

import pytest
from django.core.files.base import ContentFile
from django.core.management import CommandError, call_command
from django.utils import timezone

from orders.models import Invoice, Order, Product, User


@pytest.fixture(autouse=True)
def demo_login(monkeypatch):
    monkeypatch.setenv("DEMO_USERNAME", "demo")
    monkeypatch.setenv("DEMO_PASSWORD", "public-password")


def age(order, **time):
    Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(**time))


def test_the_demo_account_can_log_in_and_see_products(db, client):
    call_command("seed_demo")

    login = client.post("/api/login/", {"username": "demo", "password": "public-password"})
    token = login.json()["token"]
    products = client.get("/api/products/", headers={"Authorization": f"Token {token}"})
    assert len(products.json()) == 5


def test_the_demo_account_cannot_open_the_admin(db, client):
    call_command("seed_demo")

    client.force_login(User.objects.get(username="demo"))
    assert client.get("/admin/").status_code == 302


def test_running_it_again_refills_the_stock(db):
    call_command("seed_demo")
    Product.objects.filter(sku="LADDER-3M").update(on_hand=0)

    call_command("seed_demo")

    assert Product.objects.get(sku="LADDER-3M").on_hand == 5


def test_only_old_demo_orders_are_deleted(
    alice, make_order, django_capture_on_commit_callbacks
):
    call_command("seed_demo")
    demo = User.objects.get(username="demo")
    old, recent, someone_elses = make_order(demo), make_order(demo), make_order(alice)
    age(old, hours=25)
    age(recent, hours=23)
    age(someone_elses, hours=25)
    invoice = Invoice(order=old)
    invoice.pdf.save("old.pdf", ContentFile(b"pdf"))

    with django_capture_on_commit_callbacks(execute=True):
        call_command("seed_demo")

    assert set(Order.objects.all()) == {recent, someone_elses}
    assert not invoice.pdf.storage.exists(invoice.pdf.name)


def test_the_public_password_is_never_set_on_another_account(db):
    User.objects.create_superuser("demo", password="private-password", role=User.Role.STAFF)

    with pytest.raises(CommandError):
        call_command("seed_demo")

    assert User.objects.get(username="demo").check_password("private-password")
