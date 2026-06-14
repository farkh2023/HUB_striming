# Build Stage
FROM node:20-alpine AS builder
WORKDIR /app

# Copy root configurations
COPY package*.json tsconfig.json ./

# Copy packages and apps structures
COPY packages/db/package*.json ./packages/db/
COPY apps/api/package*.json ./apps/api/

# Install dependencies (workspaces will link packages correctly)
RUN npm ci

# Copy db source code and generate client
COPY packages/db/ ./packages/db/
RUN npm run build --workspace=packages/db

# Copy api source code and build
COPY apps/api/ ./apps/api/
RUN npm run build --workspace=api

# Production Stage
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
COPY packages/db/package*.json ./packages/db/
COPY apps/api/package*.json ./apps/api/

# Install only production dependencies
RUN npm ci --omit=dev

# Copy compiled files from builder
COPY --from=builder /app/packages/db/dist ./packages/db/dist
COPY --from=builder /app/packages/db/node_modules/.prisma ./packages/db/node_modules/.prisma
COPY --from=builder /app/packages/db/prisma ./packages/db/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist

EXPOSE 3000
ENV PORT=3000
ENV NODE_ENV=production

CMD ["node", "apps/api/dist/index.js"]
