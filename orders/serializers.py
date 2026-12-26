from rest_framework import serializers

from .models import Product


class ProductSerializer(serializers.ModelSerializer):
    available = serializers.IntegerField()

    class Meta:
        model = Product
        fields = ["id", "sku", "name", "price", "available"]
