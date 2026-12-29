# Django, Celery and Redis in one container, for Northflank's free plan.
# Build it from the project folder: docker build -f northflank/Dockerfile .
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends redis-server && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --no-create-home app && mkdir -p media staticfiles && chown app media staticfiles
CMD ["bash", "northflank/start.sh"]
