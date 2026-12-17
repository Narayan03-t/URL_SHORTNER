FROM node:22-alpine AS base
WORKDIR /app

# Install production dependencies reproducibly
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source
COPY app.js ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "app.js"]
