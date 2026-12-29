FROM node:26.15.1-alpine AS dev
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
CMD ["npm", "run", "dev"]

# Used by docker-compose.prod.yml.
FROM dev AS production
RUN npm run build && chown -R node .next
ENV NODE_ENV=production
USER node
CMD ["npm", "start"]
