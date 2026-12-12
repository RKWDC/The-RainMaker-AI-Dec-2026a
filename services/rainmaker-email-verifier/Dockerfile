FROM node:20-alpine

WORKDIR /app
COPY package.json server.mjs ./

RUN adduser -D verifier
USER verifier

EXPOSE 8787
CMD ["node", "server.mjs"]
