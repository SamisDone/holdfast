#!/bin/bash
# Runs the whole backend. If any part stops, the container stops, and Northflank
# starts it again.
set -eu

if [ "$(id -u)" = 0 ]; then
  # A new volume belongs to root.
  chown app media
  exec setpriv --reuid app --regid app --init-groups bash "$0"
fi

# Gives the parts 20 seconds to finish what they are doing. Celery would otherwise
# wait forever for a Redis that has stopped.
stop_all() {
  trap "" TERM
  parts=$(jobs -p)
  kill 0
  (sleep 20; kill -KILL 0) &
  wait $parts
}
trap stop_all EXIT
trap 'exit 0' TERM INT

redis-server --bind 127.0.0.1 --save "" --appendonly no &
until redis-cli ping >/dev/null 2>&1; do sleep 0.2; done

python manage.py migrate
python manage.py collectstatic --noinput

celery -A config worker --beat -s /tmp/celerybeat-schedule --concurrency 1 -l info &

if [ -n "${DEMO_USERNAME:-}" ]; then
  while true; do
    python manage.py seed_demo || true
    sleep 3600
  done &
fi

gunicorn config.wsgi --bind 0.0.0.0:8000 --workers 1 --threads 4 --no-control-socket &

wait -n
exit 1
