FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json ./
RUN npm install
COPY web/ ./
COPY articles /articles
COPY data /data
COPY shared /shared
COPY scripts /scripts
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package.json
COPY server/src server/src
COPY shared shared
COPY --from=web /web/dist server/public
ENV NODE_ENV=production
ENV PORT=80
ENV DATA_DIR=/app/data
ENV MEDIA_DIR=/app/media
ENV PUBLIC_DIR=/app/server/public
EXPOSE 80
CMD ["node", "server/src/index.js"]
