FROM node:24-slim AS base
WORKDIR /repo
RUN corepack enable

# --- 1. Build da API + Morpheus ---
FROM base AS api-build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
COPY packages packages
COPY apps/api apps/api
RUN pnpm install --frozen-lockfile --filter "bailly-api..." \
  && pnpm --filter bailly-api run morpheus:data

# --- 2. Build do Frontend Nuxt ---
FROM base AS web-build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
COPY packages packages
COPY apps/web apps/web
RUN pnpm install --frozen-lockfile --filter "bailly-app..."
ENV NUXT_PUBLIC_API_HOST=https://ddgp.classicas-digitais.net/_api
RUN pnpm --filter bailly-app run build

# --- 3. Imagem Final Unificada (Porta 7860 para Hugging Face Spaces) ---
FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends nginx && rm -rf /var/lib/apt/lists/*

WORKDIR /repo
COPY --from=api-build /repo/package.json /repo/pnpm-workspace.yaml /repo/.node-version ./
COPY --from=api-build /repo/node_modules ./node_modules
COPY --from=api-build /repo/packages ./packages
COPY --from=api-build /repo/apps/api ./apps/api
COPY --from=web-build /repo/apps/web/.output /repo/apps/web/.output

# Copia e já descompacta o banco SQLite do DDGP na imagem
COPY apps/api/database/bailly-rev6.db.gz /repo/apps/api/database/bailly-rev6.db.gz
RUN gunzip /repo/apps/api/database/bailly-rev6.db.gz

# Configuração completa do Nginx compatível com usuário não-root (UID 1000)
RUN cat << 'NGINX' > /etc/nginx/nginx.conf
worker_processes auto;
pid /tmp/nginx.pid;
error_log /dev/stderr warn;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    access_log /dev/stdout;

    client_body_temp_path /tmp/nginx_client_body;
    proxy_temp_path /tmp/nginx_proxy;
    fastcgi_temp_path /tmp/nginx_fastcgi;
    uwsgi_temp_path /tmp/nginx_uwsgi;
    scgi_temp_path /tmp/nginx_scgi;

    sendfile on;
    keepalive_timeout 65;

    server {
        listen 7860;
        server_name _;

        location /_api/ {
            proxy_pass http://127.0.0.1:3000/;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location / {
            proxy_pass http://127.0.0.1:3001;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
NGINX

# Script de inicialização dos 3 serviços (API + Web + Nginx)
RUN cat << 'START' > /repo/start.sh
#!/bin/sh
set -e

echo "Iniciando API DDGP na porta 3000..."
(cd /repo/apps/api && PORT=3000 NODE_ENV=production node src/node.ts) &

echo "Iniciando Frontend Nuxt na porta 3001..."
(cd /repo/apps/web && PORT=3001 NODE_ENV=production NUXT_API_SERVER_HOST=http://127.0.0.1:3000 NUXT_PUBLIC_API_HOST=https://ddgp.classicas-digitais.net/_api node .output/server/index.mjs) &

echo "Iniciando Nginx na porta 7860..."
exec nginx -g "daemon off;"
START
RUN chmod +x /repo/start.sh

# Permissões para o usuário não-root exigido pelo Hugging Face Spaces (UID 1000)
RUN mkdir -p /repo/apps/web/.data && chown -R 1000:1000 /repo

USER 1000
EXPOSE 7860
CMD ["/repo/start.sh"]
