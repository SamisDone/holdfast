import pytest

from orders.models import Order
from orders.tasks import create_invoice


def test_order_list_contains_only_own_orders(alice, bob, make_order, client_for):
    make_order(alice)
    own = make_order(bob)

    response = client_for(bob).get("/api/orders/")

    assert [order["id"] for order in response.data["results"]] == [own.id]


@pytest.mark.parametrize(
    ("method", "action"),
    [("get", ""), ("post", "confirm/"), ("post", "cancel/")],
)
def test_another_partners_order_returns_404(
    alice, bob, make_order, client_for, method, action
):
    order = make_order(alice)

    response = getattr(client_for(bob), method)(f"/api/orders/{order.id}/{action}")

    assert response.status_code == 404
    order.refresh_from_db()
    assert order.status == Order.Status.HELD


def test_another_partners_invoice_returns_404(alice, bob, make_order, client_for):
    order = make_order(alice, status=Order.Status.CONFIRMED)
    create_invoice(order.id)
    url = f"/api/orders/{order.id}/invoice/"

    assert client_for(alice).get(url).status_code == 200
    assert client_for(bob).get(url).status_code == 404


def test_responses_never_include_internal_cost(alice, make_order, client_for):
    order = make_order(alice)
    client = client_for(alice)

    for url in ["/api/products/", "/api/orders/", f"/api/orders/{order.id}/"]:
        response = client.get(url)
        assert response.status_code == 200
        assert b"LADDER" in response.content
        assert b"internal_cost" not in response.content
