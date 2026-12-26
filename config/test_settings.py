from .settings import *

# Tests must not publish to the Redis that the running worker reads from.
CELERY_BROKER_URL = "memory://"
