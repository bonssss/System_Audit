FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs OpenSSL
RUN apk add --no-cache openssl

FROM base AS build
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/parser/package.json ./packages/parser/
COPY packages/security/package.json ./packages/security/
COPY packages/scanner-core/package.json ./packages/scanner-core/
COPY packages/reports/package.json ./packages/reports/
# The postinstall script needs the Prisma schema, which is copied below
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/login || exit 1
# db push only adds what is missing and stops if a change would lose data
CMD ["sh", "-c", "npx prisma db push --skip-generate --schema=apps/web/prisma/schema.prisma && npm run start"]
