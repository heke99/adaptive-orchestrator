FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY services/control-api/package.json services/control-api/package.json
COPY packages packages
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY services/control-api services/control-api
RUN pnpm --filter @adaptive/control-api build
EXPOSE 8000
CMD ["pnpm", "--filter", "@adaptive/control-api", "start"]
