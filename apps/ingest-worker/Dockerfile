FROM node:22.23.2-bookworm
WORKDIR /app
COPY . .
RUN npm ci --no-audit --no-fund && npm run build -w packages/domain -w packages/core -w packages/application -w packages/infrastructure -w apps/ingest-worker
CMD ["npm", "run", "start", "-w", "@tecnoria-chat/ingest-worker", "--", "--watch"]
