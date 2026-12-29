from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.generics import ListAPIView
from rest_framework.negotiation import BaseContentNegotiation
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .models import Invoice, Order, Product
from .serializers import OrderSerializer, ProductSerializer
from .services import cancel_order, confirm_order


class IgnoreAcceptHeader(BaseContentNegotiation):
    """Without this, "Accept: application/pdf" gets a 406: only JSON has a renderer."""

    def select_renderer(self, request, renderers, format_suffix=None):
        return renderers[0], renderers[0].media_type


class ProductListView(ListAPIView):
    serializer_class = ProductSerializer

    def get_queryset(self):
        return Product.objects.with_available().order_by("id")


class OrderPagination(PageNumberPagination):
    page_size = 50


class OrderViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = OrderSerializer
    pagination_class = OrderPagination
    lookup_value_converter = "int"

    def get_queryset(self):
        return (
            Order.objects.filter(partner=self.request.user.partner)
            .prefetch_related("items__product")
            .order_by("-id")
        )

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk):
        order = confirm_order(pk, request.user.partner)
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk):
        order = cancel_order(pk, request.user.partner)
        return Response(self.get_serializer(order).data)

    @action(detail=True, content_negotiation_class=IgnoreAcceptHeader)
    def invoice(self, request, pk):
        invoice = get_object_or_404(Invoice, order=self.get_object())
        return FileResponse(invoice.pdf.open(), as_attachment=True)
