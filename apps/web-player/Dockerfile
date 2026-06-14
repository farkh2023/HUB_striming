# Build Stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
COPY apps/web-player/package*.json ./apps/web-player/
RUN npm ci
COPY apps/web-player ./apps/web-player
RUN npm run build --workspace=web-player

# Serve Stage
FROM nginx:alpine
COPY --from=builder /app/apps/web-player/dist /usr/share/nginx/html
COPY apps/web-player/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 5173
CMD ["nginx", "-g", "daemon off;"]
