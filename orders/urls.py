from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import OrderViewSet, ProductListView

router = SimpleRouter(use_regex_path=False)
router.register("orders", OrderViewSet, basename="order")

urlpatterns = [
    path("products/", ProductListView.as_view()),
    path("", include(router.urls)),
]
