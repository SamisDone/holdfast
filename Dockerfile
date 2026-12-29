FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# Used by docker-compose.prod.yml. In development the bind mount decides ownership.
RUN useradd --no-create-home app && mkdir -p media staticfiles && chown app media staticfiles
