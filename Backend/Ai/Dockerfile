
FROM node:24-bookworm-slim

ENV NODE_ENV=production
ENV PUPPETEER_CACHE_DIR=/home/node/.cache/puppeteer

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    unzip \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libexpat1 \
    libfontconfig1 \
    libgbm1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libstdc++6 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxrandr2 \
    libxrender1 \
    libxss1 \
    libxtst6 \
    xdg-utils \
    libxkbcommon0 \
    libatspi2.0-0 \
    libxshmfence1 \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /home/node/.cache/puppeteer \
  && chown -R node:node /home/node/.cache

WORKDIR /app
COPY package.json package-lock.json ./
RUN chown node:node /app

USER node
RUN npm ci --omit=dev

RUN rm -rf /home/node/.cache/puppeteer \
    && mkdir -p /home/node/.cache/puppeteer \
    && npx puppeteer browsers install chrome \
    && node -e "const p=require('puppeteer'); const fs=require('fs'); (async()=>{const path=await p.executablePath(); console.log('Chrome path:',path); if(!fs.existsSync(path)) throw new Error('Chrome executable not found: '+path)})().catch(err=>{console.error(err); process.exitCode=1})"
COPY --chown=node:node . .

EXPOSE 3002
CMD ["node", "server.js"]