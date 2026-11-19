# syntax=docker/dockerfile:1

# Dependencies in Cargo.lock declare a minimum Rust of 1.89, so build on a
# current stable image rather than the older 1.82 that predates them.
FROM rust:1-slim-bookworm AS builder
WORKDIR /app

# Cache dependency compilation separately from application code. Cargo.toml
# declares a lib and a bin, so both placeholder sources are required.
COPY Cargo.toml Cargo.lock ./
RUN mkdir -p src \
    && printf '' > src/lib.rs \
    && printf 'fn main() {}\n' > src/main.rs \
    && cargo build --release \
    && rm -rf src

COPY src ./src
COPY migrations ./migrations
RUN cargo build --release

FROM debian:bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --create-home --uid 10001 app

COPY --from=builder /app/target/release/backend /usr/local/bin/backend
# Migrations are embedded at compile time by sqlx; kept here so `sqlx migrate`
# tooling can also inspect them inside the image.
COPY migrations ./migrations

# Markdown memories live on a volume; the SQLite index is derived and rebuilt
# on boot. Background jobs run in-process, so this image is the whole backend.
RUN mkdir -p /data/memory && chown -R app:app /data
VOLUME ["/data"]

ENV APP_HOST=0.0.0.0 \
    APP_PORT=4000 \
    PORT=4000 \
    MEMORY_ROOT=/data/memory \
    MEMORY_DB=/data/memory.db \
    RUST_LOG=backend=info,tower_http=info

USER app
EXPOSE 4000

ENTRYPOINT ["/usr/local/bin/backend"]
