FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend ./backend
COPY assets ./assets
COPY src ./src
COPY styles ./styles
COPY vendor ./vendor
COPY index.html controller.html manifest.webmanifest service-worker.js ./

ENV APP_ENV=production
ENV GS_HOST=0.0.0.0
ENV GS_PORT=8080

EXPOSE 8080

RUN adduser --disabled-password --gecos "" appuser && mkdir -p /app/data && chown -R appuser:appuser /app
USER appuser

CMD ["sh", "-c", "uvicorn backend.app:app --host 0.0.0.0 --port ${PORT:-8080}"]
