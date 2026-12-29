from functools import wraps
from ipaddress import ip_address, ip_network

from django.core.cache import cache
from django.http import HttpResponse

MAX_FAILURES = 10
WINDOW_SECONDS = 15 * 60


def client_network(request):
    # The last address is the one our own proxy saw. A client can invent the others.
    forwarded = request.headers.get("X-Forwarded-For", request.META["REMOTE_ADDR"])
    address = ip_address(forwarded.split(",")[-1].strip())
    if address.version == 6 and address.ipv4_mapped:
        address = address.ipv4_mapped
    # One IPv6 customer usually has a whole /64 to pick addresses from.
    return ip_network((address, 64 if address.version == 6 else 32), strict=False)


def limit_failed_logins(view, success_status):
    """Answer 429 to an address with too many recent failures, before checking a password."""

    @wraps(view)
    def limited(request, *args, **kwargs):
        if request.method != "POST":
            return view(request, *args, **kwargs)

        key = f"failed-logins:{client_network(request)}"
        if cache.get(key, 0) >= MAX_FAILURES:
            return HttpResponse(
                "Too many failed logins. Try again in 15 minutes.",
                status=429,
                content_type="text/plain",
            )
        response = view(request, *args, **kwargs)
        if response.status_code != success_status:
            cache.add(key, 0, WINDOW_SECONDS)
            cache.incr(key)
        return response

    return limited
