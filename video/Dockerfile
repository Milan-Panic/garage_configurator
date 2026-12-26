# Alat za video, odvojen od sajta. Biblioteke su one koje traži Chrome Headless Shell.
FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libnss3 libdbus-1-3 libatk1.0-0 libgbm1 libasound2 libxrandr2 libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 && rm -rf /var/lib/apt/lists/*
WORKDIR /video
COPY package.json package-lock.json* ./
RUN npm install && npx remotion browser ensure
COPY remotion.config.js ./
