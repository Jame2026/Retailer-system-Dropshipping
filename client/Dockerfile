# syntax=docker/dockerfile:1

# Vite inlines VITE_* at build time, so they must be build args, not runtime env.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . ./
ARG VITE_API_BASE_URL=http://localhost:4100
ARG VITE_APP_MODE=all
ARG VITE_APP_NAME="Retailer Dropshipping"
ARG VITE_GOOGLE_CLIENT_ID=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_MODE=$VITE_APP_MODE \
    VITE_APP_NAME=$VITE_APP_NAME \
    VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
