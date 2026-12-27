# Holdfast

Holdfast is an ordering API that lets a company's partners order from its stock. When many partners order the last few units at the same moment, a simple "check stock, then save" can accept them all and sell units that don't exist. Holdfast prevents this by locking the product, counting what is left, and holding the units for 15 minutes while the partner confirms.

Built with Django, Django REST Framework, PostgreSQL, Celery and Redis.

## See the problem

`race_demo` places 20 orders at the same moment for a product with 5 in stock.

With the lock, as the API runs:

```
$ docker compose exec web python manage.py race_demo
Row lock:         ON
Units in stock:   5
Orders placed:    20 at once, 1 unit each
Accepted:         5
Rejected (409):   15
Units held in DB: 5
NOT OVERSOLD
```

With the lock switched off, inside the demo only:

```
$ docker compose exec web python manage.py race_demo --no-lock
Row lock:         OFF
Units in stock:   5
Orders placed:    20 at once, 1 unit each
Accepted:         20
Rejected (409):   0
Units held in DB: 20
OVERSOLD by 15 units
```

## Run it

You need Git and Docker with Compose. Port 8000 must be free.

```
git clone https://github.com/SamisDone/holdfast.git
cd holdfast
cp .env.example .env
docker compose up -d --build
docker compose exec web python manage.py seed
docker compose exec web pytest
```

If `seed` says a table does not exist, the migrations are still running. Wait a few seconds and run it again.

`seed` creates 5 products, two partner users (`alice` and `bob`) and an admin user (`staff`). Their password is `SEED_PASSWORD` in `.env`, which is `change-me` unless you edit it.

- Admin: http://localhost:8000/admin/, as `staff`
- API: get a token as `alice`, then use it to list the products:

```
curl -d "username=alice&password=change-me" http://localhost:8000/api/login/
curl -H "Authorization: Token <token>" http://localhost:8000/api/products/
```

`docker compose down` stops everything. Add `-v` to delete the data too.

## How it works

```mermaid
flowchart LR
    order[Place order] -->|enough stock| held[HELD]
    order -->|not enough| rejected[409, nothing saved]
    held -->|confirm| confirmed[CONFIRMED]
    held -->|cancel| cancelled[CANCELLED]
    held -->|15 minutes pass| expired[EXPIRED]
    confirmed -->|Celery task| invoice[PDF invoice]
```

1. **Hold:** placing an order reserves its units for 15 minutes. If any item is short, the whole order is rejected.
2. **Confirm:** confirming takes the units out of stock. Confirming twice takes them only once.
3. **Expire:** a hold stops counting as soon as its time is up. A task that runs every minute then marks it `EXPIRED`.
4. **Invoice:** a background task creates the PDF. If Redis was down at confirm time, a task that runs every 5 minutes queues the missing invoice.

The locking code is in [orders/services.py](orders/services.py), and the background tasks are in [orders/tasks.py](orders/tasks.py).

## Key decisions

- **Lock, then count:** the next order waits for the lock, so its count includes the hold made just before it.
- **Lock products in id order:** two orders for the same products cannot each wait for the other forever.
- **404 for another partner's order:** a 403 would reveal that the order exists.
- **The admin changes stock by an amount, not to a number:** a page opened before a sale cannot put the sold units back.
- **The invoice task can safely run twice:** it locks the order and stops if the invoice is already there.

## Known limitations

- If the database fails just after a PDF is written, an unused file can stay on disk.
- It has not run in production. The Compose setup uses Django's development server.
