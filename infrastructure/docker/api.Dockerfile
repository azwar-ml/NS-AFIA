FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
# The shared plan rules are plain JavaScript that the API loads at run time.
COPY packages/plan-rules packages/plan-rules
RUN corepack enable && pnpm --filter ./apps/api... install --frozen-lockfile
COPY apps/api/src apps/api/src
COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY database/prisma/schema.prisma database/prisma/schema.prisma
COPY scripts/generate-prisma.cjs scripts/generate-prisma.cjs
RUN pnpm --dir apps/api run prisma:generate && pnpm --dir apps/api run build

FROM node:22-bookworm-slim
WORKDIR /app/apps/api
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/apps/api/node_modules ./node_modules
COPY --from=build /app/packages/plan-rules /app/packages/plan-rules
COPY --from=build /app/apps/api/dist ./dist
# For the release step only: `npm run release:migrate` applies the migrations before a new version starts.
# Starting the API (CMD below) never runs a migration.
COPY --from=build /app/apps/api/package.json ./package.json
COPY database/prisma /app/database/prisma
USER node
EXPOSE 8000
CMD ["node", "dist/main.js"]
