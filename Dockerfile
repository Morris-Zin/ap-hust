# One image, one process: the Rust core serves the API and the static web export.
# Final image is ~30 MB; the process idles at ~10 MB RSS.

# ---- web: static export, precompressed
FROM node:22-slim AS web
RUN apt-get update && apt-get install -y --no-install-recommends brotli && rm -rf /var/lib/apt/lists/*
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
# Same origin as the API.
ENV NEXT_PUBLIC_API_URL="" \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build \
 && find out -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' -o -name '*.json' -o -name '*.svg' -o -name '*.txt' -o -name '*.xml' -o -name '*.map' \) \
      -size +512c -exec sh -c 'brotli -q 11 -k "$1" && gzip -9 -k "$1"' _ {} \;

# ---- core
FROM rust:1-slim AS core
WORKDIR /src
COPY core/Cargo.toml core/Cargo.lock ./
COPY core/src ./src
RUN cargo build --release

# ---- runtime
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=core /src/target/release/ap_core /ap_core
COPY --from=web /web/out /web
ENV BIND_ADDR=0.0.0.0:8080 STATIC_DIR=/web WORKER_THREADS=2 DB_MAX_CONNECTIONS=10
EXPOSE 8080
ENTRYPOINT ["/ap_core"]
