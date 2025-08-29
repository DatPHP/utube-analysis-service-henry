# Dockerfile
FROM node:18-slim

# Install dependencies for puppeteer & ffmpeg
RUN apt-get update && apt-get install -y \
  ca-certificates \
  wget \
  ffmpeg \
  chromium \
  fonts-liberation \
  libnss3 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libcups2 \
  libx11-6 \
  libxcomposite1 \
  libxrandr2 \
  libxss1 \
  libxext6 \
  libasound2 \
  --no-install-recommends && \
  rm -rf /var/lib/apt/lists/*

ENV CHROMIUM_PATH=/usr/bin/chromium

# Set working dir
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --production

# Copy app
COPY . .

EXPOSE 8080
ENV PORT=8080

CMD ["node", "index.js"]
