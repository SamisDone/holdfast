from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Invoice, Order, OrderItem, Partner, Product, User


class ViewOnly:
    """Orders and invoices change only through the API, which takes the locks."""

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(User)
class HoldfastUserAdmin(UserAdmin):
    list_display = ["username", "role", "partner", "is_staff"]
    fieldsets = UserAdmin.fieldsets + (("Holdfast", {"fields": ["role", "partner"]}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Holdfast", {"fields": ["role", "partner"]}),)


@admin.register(Partner)
class PartnerAdmin(admin.ModelAdmin):
    list_display = ["name"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["sku", "name", "price", "internal_cost", "on_hand"]


class OrderItemInline(ViewOnly, admin.TabularInline):
    model = OrderItem


@admin.register(Order)
class OrderAdmin(ViewOnly, admin.ModelAdmin):
    list_display = ["id", "partner", "status", "hold_expires_at", "created_at"]
    list_filter = ["status", "partner"]
    inlines = [OrderItemInline]


@admin.register(Invoice)
class InvoiceAdmin(ViewOnly, admin.ModelAdmin):
    list_display = ["order", "created_at"]
