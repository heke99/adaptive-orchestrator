FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY services/telemetry-ingestor/package.json services/telemetry-ingestor/package.json
COPY packages packages
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY services/telemetry-ingestor services/telemetry-ingestor
RUN pnpm --filter @adaptive/telemetry-ingestor build
EXPOSE 8300
CMD ["pnpm", "--filter", "@adaptive/telemetry-ingestor", "start"]
