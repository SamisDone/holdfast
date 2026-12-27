from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.db.models import F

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


class ProductChangeForm(forms.ModelForm):
    stock_change = forms.IntegerField(
        required=False,
        help_text="Units to add to the current stock. Use a minus sign to take units away.",
    )

    def clean_stock_change(self):
        change = self.cleaned_data["stock_change"] or 0
        # The admin saves inside a transaction, so this lock lasts until the
        # change is stored and no order can be confirmed in between.
        on_hand = Product.objects.select_for_update().get(pk=self.instance.pk).on_hand
        if on_hand + change < 0:
            raise forms.ValidationError(f"Only {on_hand} in stock.")
        return change


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["sku", "name", "price", "internal_cost", "on_hand"]

    def get_form(self, request, obj=None, **kwargs):
        if obj:
            kwargs["form"] = ProductChangeForm
        return super().get_form(request, obj, **kwargs)

    def get_readonly_fields(self, request, obj=None):
        # An editable count would let a page opened before a sale put the sold
        # units back. Existing products take a change to the count instead.
        return ["on_hand"] if obj else []

    def save_model(self, request, obj, form, change):
        if not change:
            return super().save_model(request, obj, form, change)
        obj.save(update_fields=["sku", "name", "price", "internal_cost"])
        Product.objects.filter(pk=obj.pk).update(
            on_hand=F("on_hand") + form.cleaned_data["stock_change"]
        )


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
