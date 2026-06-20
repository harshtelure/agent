# =============================================================================
# Self-Service Frontend - Dockerfile
# Multi-stage build for optimized production image
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Builder - Build the React application
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (cached)
RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps

# Copy source code
COPY . .

# Environment configuration
ARG REACT_APP_CHAT_API_URL=/api/
ARG REACT_APP_API_URL=/api/
ARG PUBLIC_URL=/self-service
ENV REACT_APP_CHAT_API_URL=$REACT_APP_CHAT_API_URL
ENV REACT_APP_API_URL=$REACT_APP_API_URL
ENV PUBLIC_URL=$PUBLIC_URL

# Build the application
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Runtime - Nginx server
# -----------------------------------------------------------------------------
FROM nginx:alpine AS runtime

LABEL org.opencontainers.image.title="Self-Service Frontend"
LABEL org.opencontainers.image.description="Self-Service Agent - React Frontend"
LABEL org.opencontainers.image.version="1.0.0"

# Copy custom nginx configuration as a template (envsubst resolves vars at startup)
COPY nginx.conf /etc/nginx/templates/default.conf.template

# Copy built assets from builder
COPY --from=builder /app/build /usr/share/nginx/html

# Default backend URL (overridden via docker-compose environment)
ENV BACKEND_API_URL=http://api-gateway:8081/

# Create non-root user
RUN chown -R nginx:nginx /usr/share/nginx/html && \
    chown -R nginx:nginx /var/cache/nginx && \
    chown -R nginx:nginx /var/log/nginx && \
    touch /var/run/nginx.pid && \
    chown -R nginx:nginx /var/run/nginx.pid

# Expose port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost/health || exit 1

# Start nginx
CMD ["/bin/sh", "-c", "envsubst '${BACKEND_API_URL}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
