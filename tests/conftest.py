from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from orders.models import Order, Partner, Product, User


@pytest.fixture(autouse=True)
def temporary_media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture(autouse=True)
def no_failed_logins():
    cache.clear()


def create_partner_user(name):
    partner = Partner.objects.create(name=name)
    return User.objects.create_user(name, partner=partner)


@pytest.fixture
def alice(db):
    return create_partner_user("alice")


@pytest.fixture
def bob(db):
    return create_partner_user("bob")


@pytest.fixture
def product(db):
    return Product.objects.create(
        sku="LADDER",
        name="Ladder",
        price=Decimal("119.00"),
        internal_cost=Decimal("71.50"),
        on_hand=5,
    )


@pytest.fixture
def make_order(product):
    def make(user, quantity=2, status=Order.Status.HELD, expires_in=timedelta(minutes=15)):
        order = Order.objects.create(
            partner=user.partner,
            created_by=user,
            status=status,
            hold_expires_at=timezone.now() + expires_in,
        )
        order.items.create(product=product, quantity=quantity, unit_price=product.price)
        return order

    return make


@pytest.fixture
def client_for():
    def make(user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    return make
