<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.png">
  <img src="docs/images/banner-light.png" alt="Holdfast. 20 orders at the same moment, 5 units left. Exactly 5 orders get through.">
</picture>

[![Tests](https://github.com/SamisDone/holdfast/actions/workflows/test.yml/badge.svg)](https://github.com/SamisDone/holdfast/actions/workflows/test.yml)

Holdfast is an ordering API that lets a company's partners order from its stock. When many partners order the last few units at the same moment, a simple "check stock, then save" can accept them all and sell units that don't exist. Holdfast prevents this by locking the product, counting what is left, and holding the units for 15 minutes while the partner confirms.

Built with Django, Django REST Framework, PostgreSQL, Celery and Redis. The partner site is in Next.js.

## Try it live

| Site | https://p01--holdfast--vt7f976qdfrm.code.run |
| --- | --- |
| Username | `demo` |
| Password | `holdfast-demo` |

Everyone shares this account, and its orders are deleted after a day. The site's [How it works](https://p01--holdfast--vt7f976qdfrm.code.run/how-it-works) page shows what Django, Celery and Redis each do.

## What it looks like

Two partners order the last 5 ladders at the same moment. Bob gets them, and Alice is told there are none left:

![Alice and Bob both order 5 ladders. Bob's order is held for 15 minutes. Alice's page says that nothing was ordered because 0 are available.](docs/images/race.gif)

An order from login to invoice. The units are held while the partner decides, and Celery makes the invoice after they confirm:

![The demo user logs in, orders gloves and tape measures, sees the order held with a countdown, confirms it, and gets a button to download the invoice.](docs/images/order.gif)

The invoice:

![A PDF invoice for order 1 with two products and a total of 49.10.](docs/images/invoice.png)

Staff see every partner's orders in the Django admin:

![The Django admin with a list of orders, their partner, status and expiry time, and filters for status and partner.](docs/images/admin.png)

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

You need Git and Docker with Compose. Ports 3000 and 8000 must be free.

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

- Partner site: http://localhost:3000, as `alice` or `bob`
- Admin: http://localhost:8000/admin/, as `staff`
- API: get a token as `alice`, then use it to list the products:

```
curl -d "username=alice&password=change-me" http://localhost:8000/api/login/
curl -H "Authorization: Token <token>" http://localhost:8000/api/products/
```

Edits in `frontend/src` show up in the browser on their own. After adding a new page, run `docker compose restart frontend`. After changing any other file in `frontend/`, run `docker compose up -d --build`.

`docker compose down` stops everything. Add `-v` to delete the data too.

## Run the tests

The Django tests run in the local stack:

```
docker compose exec web pytest
```

The browser tests need [Node.js](https://nodejs.org) 26 as well. They start a second copy of the whole stack, with its own database, invoices and port (3100), so they do not touch your local data:

```
cd frontend
npm ci
npx playwright install chromium
npm test
npm run test:e2e
```

The second stack keeps running, which makes the next run faster. To stop it, run this from the project folder:

```
docker compose -f docker-compose.yml -f docker-compose.test.yml down
```

GitHub Actions runs all of these on every push.

## API

Every request except login needs the header `Authorization: Token <token>`.

| Request | What it does |
| --- | --- |
| `POST /api/login/` | Returns a token for a username and password |
| `GET /api/products/` | Lists products with the units available now |
| `POST /api/orders/` | Places an order and holds its units |
| `GET /api/orders/` | Lists your company's orders, newest first, 50 per page (`?page=2`) |
| `GET /api/orders/<id>/` | Shows one order |
| `POST /api/orders/<id>/confirm/` | Confirms a held order |
| `POST /api/orders/<id>/cancel/` | Cancels a held order |
| `GET /api/orders/<id>/invoice/` | Downloads the PDF, or returns 404 until it is ready |

An order is a list of products and quantities:

```
{"items": [{"product": 1, "quantity": 2}, {"product": 4, "quantity": 1}]}
```

## Run it in production

`docker-compose.prod.yml` runs everything on one Linux server with Docker. It replaces the development servers with production ones, runs the app as a non-root user, turns debug mode off, and adds [Caddy](https://caddyserver.com), which gets the HTTPS certificates itself.

| Address | What it serves |
| --- | --- |
| `https://<DOMAIN>` | Partner site |
| `https://api.<DOMAIN>/api/` | API |
| `https://api.<DOMAIN>/admin/` | Admin |

1. Point `<DOMAIN>` and `api.<DOMAIN>` at the server, and open ports 80 and 443. Without a domain, use the server's IP address with [sslip.io](https://sslip.io), such as `203-0-113-7.sslip.io`.
2. In `.env`, set `DOMAIN`, and set `SECRET_KEY` and `POSTGRES_PASSWORD` to long random values. The app refuses to start with the example `SECRET_KEY`.
3. Start it and create an admin user. Do not run `seed`, which creates users that share one password.

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec web python manage.py createsuperuser
```

After 10 failed logins, an address has to wait 15 minutes. This relies on Caddy being the first thing a visitor reaches. If you put another proxy or a CDN in front of it, set Caddy's `trusted_proxies`, or all visitors will share one limit.

To let anyone try the site, set `DEMO_USERNAME` and `DEMO_PASSWORD` in `.env` before starting it. The login page then shows them. `seed_demo` creates that account and the sample products. Run it every hour to refill the stock and delete demo orders older than a day:

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec web python manage.py seed_demo
```

Do not use it on a site with real products that share the sample SKUs, because it resets their stock.

The data lives in two Docker volumes, `pgdata` for the database and `media` for the invoices. Back up both.

### The live site

The live site runs on [Northflank](https://northflank.com)'s free plan, which allows two services and one database:

| Part | What it runs |
| --- | --- |
| `holdfast` | The partner site, from `frontend/Dockerfile` |
| `holdfast-api` | Django, Celery and Redis in one container, from [northflank/Dockerfile](northflank/Dockerfile) |
| `holdfast-db` | PostgreSQL |

[northflank/start.sh](northflank/start.sh) starts the backend and runs `seed_demo` every hour. If any part of it stops, the container stops too, and Northflank starts it again. The invoices are on a volume mounted at `/app/media`.

## How it works

```mermaid
flowchart LR
    partner([Partner]) --> next[Next.js site]
    next --> django[Django API and admin]
    staff([Staff]) --> django
    django -->|locks and counts stock| pg[(PostgreSQL)]
    django -->|queues invoices, counts failed logins| redis[(Redis)]
    beat[Celery beat] -->|queues the scheduled tasks| redis
    redis --> worker[Celery worker]
    worker -->|expires holds, saves invoices| pg
```

What happens to an order:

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
- **The invoice task can safely run twice:** it locks the order and stops if the invoice is already there. A retry after a failed save writes over the file the failed attempt left.

## Known limitations

- Nobody can log in while Redis is down, because the failed logins are counted there.
- Login tokens do not expire. Logging out of the partner site removes the token from the browser but does not revoke it. Staff can delete one in the admin to revoke it.
- Invoices use a built-in PDF font that covers Western European text only. Other scripts do not print correctly.
