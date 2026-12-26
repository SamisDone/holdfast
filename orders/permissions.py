from rest_framework.permissions import BasePermission

from .models import User


class IsPartnerUser(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return (
            user.is_authenticated
            and user.role == User.Role.PARTNER
            and user.partner_id is not None
        )
