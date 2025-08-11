# syntax=docker/dockerfile:1

# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install deps (clean, reproducible)
COPY package.json package-lock.json ./
RUN npm ci

# Build app
COPY . .
RUN npm run build


# Production stage: serve with nginx
FROM nginx:1.27-alpine AS production

WORKDIR /usr/share/nginx/html

# Copy nginx config with SPA fallback
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets
COPY --from=builder /app/dist .

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]


