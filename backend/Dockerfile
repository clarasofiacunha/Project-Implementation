FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY migrations ./migrations
COPY scripts ./scripts
COPY seeds ./seeds

EXPOSE 3000

CMD ["npm", "start"]
