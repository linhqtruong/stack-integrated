# syntax=docker/dockerfile:1

FROM --platform=linux/amd64 node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/api/package.json packages/api/package.json
COPY packages/web/package.json packages/web/package.json
RUN npm ci

COPY . .
RUN npm run build

FROM --platform=linux/amd64 node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json ./
COPY packages/api/package.json packages/api/package.json
RUN npm ci --omit=dev --workspace @stack/api --include-workspace-root=false

COPY --from=build /app/packages/api/dist /app/packages/api/dist
COPY --from=build /app/packages/web/dist /app/packages/web/dist

EXPOSE 3000
CMD ["node", "packages/api/dist/index.js"]
