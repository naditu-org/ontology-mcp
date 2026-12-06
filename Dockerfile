FROM node:22-alpine

WORKDIR /app

COPY package.json server.json glama.json smithery.yaml LICENSE README.md ./
COPY bin ./bin

USER node

ENTRYPOINT ["node", "/app/bin/ontology-mcp.mjs"]
