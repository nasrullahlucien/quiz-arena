# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
WORKDIR /app

# Prisma engine needs OpenSSL on Alpine Linux
RUN apk add --no-cache openssl

# Copy monorepo package manifests first for layer caching
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/ui/package.json packages/ui/tsconfig.json ./packages/ui/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/
COPY apps/web/package.json ./apps/web/

RUN npm ci --no-audit --no-fund

# Copy source needed for @quiz-arena/shared and @quiz-arena/server
COPY packages/shared ./packages/shared
COPY apps/server ./apps/server

RUN npx prisma generate --schema=apps/server/prisma/schema.prisma \
 && npm run build --workspace=@quiz-arena/shared \
 && npm run build --workspace=@quiz-arena/server

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["node", "apps/server/dist/index.js"]
