from orders.views import OrderPagination


def test_order_list_is_paginated_newest_first(alice, make_order, client_for, monkeypatch):
    monkeypatch.setattr(OrderPagination, "page_size", 2)
    first, second, third = [make_order(alice, quantity=1) for _ in range(3)]
    client = client_for(alice)

    page_1 = client.get("/api/orders/").data
    page_2 = client.get(page_1["next"]).data

    assert page_1["count"] == 3
    assert [order["id"] for order in page_1["results"]] == [third.id, second.id]
    assert [order["id"] for order in page_2["results"]] == [first.id]
    assert page_2["next"] is None
