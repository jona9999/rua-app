FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm rebuild better-sqlite3 || true
COPY . .
RUN npm ci --ignore-scripts && npm run build && npm prune --omit=dev
ENV NODE_ENV=production
EXPOSE 5123
CMD ["npm", "start"]
