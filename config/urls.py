from django.contrib import admin
from django.urls import include, path
from rest_framework.authtoken.views import obtain_auth_token

from .health import health
from .login_limit import limit_failed_logins

urlpatterns = [
    path("health/", health),
    path("admin/login/", limit_failed_logins(admin.site.login, success_status=302)),
    path("admin/", admin.site.urls),
    path("api/login/", limit_failed_logins(obtain_auth_token, success_status=200)),
    path("api/", include("orders.urls")),
]
