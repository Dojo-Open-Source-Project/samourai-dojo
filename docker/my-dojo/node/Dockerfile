FROM    ghcr.io/pnpm/pnpm:12 AS base

ENV     APP_DIR=/home/node/app

RUN     set -ex && \
        apt-get update && \
        apt-get install -y gcc g++ make python3 curl cmake
RUN     pnpm runtime set node 26 -g

FROM    base AS runtime-tools

# Keep pnpm and its store in the build stage.
WORKDIR /opt/pm2
RUN     node_bin="$(PNPM_SHIM_BYPASS=1 node -p process.execPath)" && \
        cp "$node_bin" /usr/local/bin/node && \
        cp "$(dirname "$node_bin")/../LICENSE" /opt/node-LICENSE && \
        printf '{"private":true}\n' > package.json && \
        pnpm add pm2

FROM    base AS source
WORKDIR $APP_DIR
COPY    . .

FROM    source AS prod-deps
RUN     --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
        pnpm install --store-dir /var/cache/pnpm --prod --frozen-lockfile

FROM    source AS build

ARG     COMMON_BTC_NETWORK=mainnet
ENV     COMMON_BTC_NETWORK=$COMMON_BTC_NETWORK
ENV     DOJO_DOCKER_BUILD=1

RUN     --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
        pnpm install --store-dir /var/cache/pnpm --frozen-lockfile
RUN     pnpm run build

FROM    debian:trixie-slim

ENV     NODE_ENV=production
ENV     APP_DIR=/home/node/app
ENV     HOME=/home/node
ENV     PATH=/opt/pm2/node_modules/.bin:$PATH

ARG     TOR_LINUX_GID

RUN     set -ex && \
        apt-get update && \
        apt-get install -y --no-install-recommends adduser bash ca-certificates libatomic1 libstdc++6 procps && \
        rm -rf /var/lib/apt/lists/*

# PM2 needs a writable home. Dojo reads Tor hostnames through the shared group.
RUN     addgroup --system node && \
        adduser --system --ingroup node --home /home/node --shell /bin/bash node && \
        addgroup --system --gid "${TOR_LINUX_GID}" tor && \
        usermod -a -G tor node

COPY    --from=runtime-tools /usr/local/bin/node /usr/local/bin/node
COPY    --from=runtime-tools /opt/node-LICENSE /usr/local/share/doc/node/LICENSE
COPY    --from=runtime-tools /opt/pm2 /opt/pm2

WORKDIR $APP_DIR
COPY    --chown=node:node package.json LICENSE.md ./
COPY    --chown=node:node --from=prod-deps "$APP_DIR/node_modules" "$APP_DIR/node_modules"
COPY    --chown=node:node --from=build "$APP_DIR/dist" "$APP_DIR/dist"

# Copy PM2 config file
COPY    --chown=node:node ./docker/my-dojo/node/pm2.config.cjs "$APP_DIR/pm2.config.cjs"

# Copy restart script
COPY    --chown=node:node --chmod=754 ./docker/my-dojo/node/restart.sh "$APP_DIR/restart.sh"

# Copy wait-for-it script
COPY    --chown=node:node --chmod=754 ./docker/my-dojo/node/wait-for-it.sh "$APP_DIR/wait-for-it.sh"

USER    node
