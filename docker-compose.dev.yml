# Development stack. Code is mounted from your computer, so changes apply without rebuilding.
#   make dev  ->  http://localhost:5173
# Never used for evaluation.
name: l9adar-dev

include:
  - path: ./infrastructure/monitoring/docker-compose-monitoring.dev.yml

services:

  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB: ${POSTGRES_DB:?set POSTGRES_DB in .env}
      POSTGRES_USER: ${POSTGRES_USER:?set POSTGRES_USER in .env}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}
    ports:
      - "127.0.0.1:5432:5432"   # database tools on your computer only
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
      - ./infrastructure/postgres/init.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    networks: [app, data]   # dev-only: app is non-internal, so 127.0.0.1:5432 can publish
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 3s
      retries: 10

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.dev
    environment:
      HOME: /tmp
      NODE_ENV: development
      PORT: "3000"
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}?schema=public
      JWT_SECRET: ${JWT_SECRET:?set JWT_SECRET in .env}
      JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-15m}
      PUBLIC_ORIGIN: http://localhost:5173
      GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
      GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
      AI_SERVICE_URL: http://ai-service:8000
      MEDIA_DIR: /app/media
      UPLOAD_MAX_MB: ${UPLOAD_MAX_MB:-5}
    volumes:
      - ./backend:/app                 # your code, live
      - /app/node_modules              # keep the libraries installed in the image
      - media_dev_data:/app/media      # development photos, separate from production
    ports:
      - "127.0.0.1:3001:3000"
    depends_on:
      postgres:
        condition: service_healthy
    networks: [app, data]

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.dev
    environment:
      HOME: /tmp
      VITE_PROXY_TARGET: http://backend:3000   # where /api and /socket.io are forwarded
    volumes:
      - ./frontend:/app
      - /app/node_modules
    ports:
      - "127.0.0.1:5173:5173"
    depends_on:
      - backend
    networks: [app]

  ai-service:
    build:
      context: ./ai-service
      dockerfile: Dockerfile.dev
    environment:
      HOME: /tmp
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      LLM_API_KEY: ${LLM_API_KEY:-}
    volumes:
      - ./ai-service:/app
    ports:
      - "127.0.0.1:8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
    networks: [app, data]
    healthcheck:
      test: ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)\""]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

networks:
  app:
  data:
    internal: true

volumes:
  postgres_dev_data:
  media_dev_data:
