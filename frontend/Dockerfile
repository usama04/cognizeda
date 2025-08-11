# syntax=docker/dockerfile:1

# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Pass API base URL at build time so Vite can embed it
ARG VITE_API_BASE_URL
ARG VITE_BASE_PATH
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_BASE_PATH=${VITE_BASE_PATH}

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


