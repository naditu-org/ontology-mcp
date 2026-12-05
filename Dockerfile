FROM node:22-alpine

WORKDIR /app

COPY package.json server.json glama.json LICENSE README.md ./
COPY bin ./bin

USER node

ENTRYPOINT ["node", "/app/bin/ontoloji-mcp.mjs"]
