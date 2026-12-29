import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from django.db import connection, transaction
from django.urls import reverse

from orders.models import Product, User
from orders.services import confirm_order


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
