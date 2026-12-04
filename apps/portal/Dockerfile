FROM node:22.23.2-bookworm
WORKDIR /app
COPY . .
RUN npm ci --no-audit --no-fund && npm run build -w @tecnoria-chat/portal
CMD ["npm", "run", "serve:ssr", "-w", "@tecnoria-chat/portal"]
