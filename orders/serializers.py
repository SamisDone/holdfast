from rest_framework import serializers

from .models import Order, OrderItem, Product
from .services import place_order


class ProductSerializer(serializers.ModelSerializer):
    available = serializers.IntegerField()

    class Meta:
        model = Product
        fields = ["id", "sku", "name", "price", "available"]


class OrderItemSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(source="product.sku", read_only=True)
    quantity = serializers.IntegerField(min_value=1)

    class Meta:
        model = OrderItem
        fields = ["product", "sku", "quantity", "unit_price"]
        read_only_fields = ["unit_price"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, allow_empty=False)

    class Meta:
        model = Order
        fields = ["id", "status", "hold_expires_at", "created_at", "items"]
        read_only_fields = ["status", "hold_expires_at", "created_at"]

    def validate_items(self, items):
        product_ids = [item["product"].id for item in items]
        if len(product_ids) != len(set(product_ids)):
            raise serializers.ValidationError("List each product only once.")
        return items

    def create(self, validated_data):
        quantities = {item["product"].id: item["quantity"] for item in validated_data["items"]}
        return place_order(self.context["request"].user, quantities)
