from orders.models import Order


def test_confirming_twice_deducts_stock_once(alice, product, make_order, client_for):
    order = make_order(alice, quantity=2)
    client = client_for(alice)

    responses = [client.post(f"/api/orders/{order.id}/confirm/") for _ in range(2)]

    assert [response.status_code for response in responses] == [200, 200]
    order.refresh_from_db()
    product.refresh_from_db()
    assert order.status == Order.Status.CONFIRMED
    assert product.on_hand == 3


def test_confirming_a_cancelled_order_says_so_in_words(alice, make_order, client_for):
    order = make_order(alice, status=Order.Status.CANCELLED)

    response = client_for(alice).post(f"/api/orders/{order.id}/confirm/")

    assert response.status_code == 409
    assert response.json() == {"detail": "The order is already cancelled."}
