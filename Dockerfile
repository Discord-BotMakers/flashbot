FROM node:22-alpine

# yt-dlp needs python3 + ca-certificates; ffmpeg-static bundles ffmpeg
RUN apk add --no-cache python3 ca-certificates

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install --omit=dev

COPY . .

CMD [ "node", "index.js" ]
