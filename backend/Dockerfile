FROM node:22-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci
RUN npx prisma generate

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma/
# "prisma version" fetches every engine now, while files can still be written
RUN npm ci --omit=dev && npx prisma generate && npx prisma version
COPY --from=builder /app/dist ./dist

USER node
EXPOSE 5000

# Applies pending migrations before the API starts
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/server.js"]
