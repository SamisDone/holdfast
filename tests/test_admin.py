import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from django.db import connection, transaction
from django.test import Client
from django.urls import reverse

from orders.models import Invoice, Order, Product, User
from orders.services import confirm_order
from orders.tasks import create_invoice


@pytest.fixture
def admin_client(client, db):
    client.force_login(User.objects.create_superuser("staff", role=User.Role.STAFF))
    return client


def edit(client, product, **changes):
    data = {
        "sku": product.sku,
        "name": product.name,
        "price": product.price,
        "internal_cost": product.internal_cost,
        # A page opened before a sale still posts the count it was showing.
        "on_hand": product.on_hand,
        **changes,
    }
    return client.post(reverse("admin:orders_product_change", args=[product.pk]), data)


def test_stale_page_does_not_restore_sold_stock(admin_client, alice, product, make_order):
    order = make_order(alice, quantity=2)
    confirm_order(order.pk, alice.partner)

    # `product` was loaded before the sale and still says 5.
    assert edit(admin_client, product, name="Tall ladder").status_code == 302

    product.refresh_from_db()
    assert product.name == "Tall ladder"
    assert product.on_hand == 3


def test_stock_change_adds_to_the_current_count(admin_client, alice, product, make_order):
    order = make_order(alice, quantity=2)
    confirm_order(order.pk, alice.partner)

    assert edit(admin_client, product, stock_change=10).status_code == 302

    product.refresh_from_db()
    assert product.on_hand == 13


def test_stock_change_cannot_go_below_zero(admin_client, product):
    response = edit(admin_client, product, stock_change=-6)

    assert response.status_code == 200
    assert "Only 5 in stock" in response.content.decode()
    product.refresh_from_db()
    assert product.on_hand == 5


def test_new_product_takes_an_opening_count(admin_client, product):
    data = {"sku": "DRILL", "name": "Drill", "price": 10, "internal_cost": 5, "on_hand": 7}
    response = admin_client.post(reverse("admin:orders_product_add"), data)

    assert response.status_code == 302
    assert type(product).objects.get(sku="DRILL").on_hand == 7


def wait_until_a_query_is_blocked():
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        with connection.cursor() as cursor:
            # PostgreSQL otherwise repeats its first answer until the transaction ends.
            cursor.execute("SELECT pg_stat_clear_snapshot()")
            cursor.execute(
                "SELECT 1 FROM pg_stat_activity "
                "WHERE datname = current_database() AND wait_event_type = 'Lock'"
            )
            if cursor.fetchone():
                return
        time.sleep(0.05)
    raise AssertionError("The admin save never waited for the row lock.")


@pytest.mark.django_db(transaction=True)
def test_admin_save_waits_for_a_sale_in_progress(admin_client, product):
    def save_in_admin():
        try:
            return edit(admin_client, product, stock_change=10)
        finally:
            connection.close()

    with ThreadPoolExecutor(1) as pool:
        with transaction.atomic():
            # What confirm_order does: lock the row, then lower the stock.
            sold = Product.objects.select_for_update().get(pk=product.pk)
            sold.on_hand -= 2
            sold.save(update_fields=["on_hand"])
            response = pool.submit(save_in_admin)
            wait_until_a_query_is_blocked()
        assert response.result(timeout=10).status_code == 302

    product.refresh_from_db()
    assert product.on_hand == 13


@pytest.fixture
def invoice(alice, make_order):
    order = make_order(alice, status=Order.Status.CONFIRMED)
    create_invoice(order.id)
    return Invoice.objects.get(order=order)


def test_staff_can_download_an_invoice_from_its_admin_page(admin_client, invoice):
    download_url = f"/admin/orders/invoice/{invoice.id}/pdf/"
    page = admin_client.get(f"/admin/orders/invoice/{invoice.id}/change/")
    assert f'href="{download_url}"' in page.content.decode()

    response = admin_client.get(download_url)

    assert response.status_code == 200
    assert b"".join(response.streaming_content).startswith(b"%PDF")


def test_invoice_download_in_admin_needs_view_permission(alice, invoice):
    url = f"/admin/orders/invoice/{invoice.id}/pdf/"
    client = Client()

    client.force_login(alice)
    assert client.get(url).status_code == 302

    client.force_login(User.objects.create_user("clerk", is_staff=True))
    assert client.get(url).status_code == 403
