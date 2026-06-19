# ════════════════════════════════════════════════════════════
#  UCampus Backend — Production Dockerfile
#  Multi-stage build: install all → prune → minimal runtime
# ════════════════════════════════════════════════════════════

# ── Stage 1: Install ALL dependencies ────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev

# ── Stage 2: Prune to production-only deps ───────────────────────────────
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 3: Final runtime image ─────────────────────────────────────────
FROM node:20-alpine AS runtime
WORKDIR /app

# Security: non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Production node_modules only
COPY --from=prod-deps /app/node_modules ./node_modules

# Application source
COPY --chown=appuser:appgroup . .

# Remove files that must not ship
RUN rm -rf .env .env.* tests *.test.js *.spec.js nodemon.json \
           .eslintrc* .prettierrc* logs/*.log

# Ensure logs dir exists
RUN mkdir -p logs && chown appuser:appgroup logs

USER appuser

EXPOSE 5000

# Health-check for orchestrators (K8s, ECS, Fly.io, etc.)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:5000/health | grep -q '"status":"ok"' || exit 1

ENV NODE_ENV=production \
    PORT=5000

CMD ["node", "server.js"]
