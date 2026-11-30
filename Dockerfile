# Stage 1: Dependencies
FROM node:26-alpine AS deps
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
# Node 26 no longer ships corepack; pinned from npm, it still verifies the `+sha512` pin in `packageManager`.
RUN npm install -g corepack@0.36.0 --ignore-scripts && corepack enable && pnpm install --frozen-lockfile

# Stage 2: Build
FROM node:26-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
# Before the sources: npm reads the project `.npmrc`, so install the tool while only trusted files exist.
RUN npm install -g corepack@0.36.0 --ignore-scripts && corepack enable
COPY . .

RUN pnpm build

# Stage 3: Production
FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
