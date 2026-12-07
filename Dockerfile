FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
ARG NEXT_PUBLIC_PLATFORM_NAME=Flowbase
ENV NEXT_PUBLIC_PLATFORM_NAME=$NEXT_PUBLIC_PLATFORM_NAME
ENV API_INTERNAL_URL=http://api:3001
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "$(node -p 'require("./package.json").packageManager')"
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --frozen-lockfile
COPY tsconfig*.json ./
COPY apps ./apps
COPY packages ./packages
COPY scripts ./scripts
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter @dineflow/api exec prisma generate
RUN pnpm build

FROM base AS runtime
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /data/uploads && chown node:node /data/uploads
ENV NODE_ENV=production
USER node

FROM runtime AS api
EXPOSE 3001
CMD ["node","apps/api/dist/apps/api/src/main.js"]

FROM runtime AS web
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-p","3000"]
