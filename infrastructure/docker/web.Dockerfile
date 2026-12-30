FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/plan-rules packages/plan-rules
RUN corepack enable && pnpm --filter ./apps/web... install --frozen-lockfile
COPY apps/web/ apps/web/
ARG NEXT_PUBLIC_API_URL=/api
ARG API_ORIGIN
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL API_ORIGIN=$API_ORIGIN
RUN pnpm --dir apps/web run build

FROM node:22-bookworm-slim
WORKDIR /app/apps/web
ENV NODE_ENV=production
COPY --from=build /app/apps/web/package.json ./
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/apps/web/node_modules ./node_modules
COPY --from=build /app/apps/web/.next ./.next
COPY --from=build /app/apps/web/public ./public
# Pages rendered on request read the research articles and the plan rules from disk.
COPY --from=build /app/apps/web/content ./content
COPY --from=build /app/packages/plan-rules /app/packages/plan-rules
COPY --from=build /app/apps/web/next.config.js ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
