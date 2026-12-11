FROM node:22-trixie
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-21-jre-headless && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY functions/package*.json functions/
RUN npm ci --prefix functions
COPY . .
ENV VITE_FIREBASE_EMULATORS=true
CMD ["npm","run","dev"]
