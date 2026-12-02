# ---------- 1. Compilar el frontend (React + Vite) ----------
FROM node:22.12.0-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. Imagen final: API (Express) + frontend compilado ----------
FROM node:22.12.0-alpine
ENV NODE_ENV=production \
    PUBLIC_DIR=/app/public \
    PORT=8080
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY backend/src ./src
COPY backend/scripts ./scripts
COPY --from=frontend /app/frontend/dist ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:8080/api/salud >/dev/null || exit 1
CMD ["node", "src/server.js"]
