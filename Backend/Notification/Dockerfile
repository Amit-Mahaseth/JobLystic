FROM node:24-bookworm-slim

ENV NODE_ENV=production

WORKDIR /app
COPY package.json package-lock.json ./
RUN chown node:node /app

USER node
RUN npm ci --omit=dev
COPY --chown=node:node . .

EXPOSE 3001
CMD ["node", "server.js"]
