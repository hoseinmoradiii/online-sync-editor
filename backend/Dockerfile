# Stage 1: Build NestJS application
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN npm run build

# Stage 2: Production runtime
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

# Install language runtimes for the built-in code runner (Python, C/C++, Bash)
RUN apk add --no-cache wget python3 bash gcc g++ musl-dev

COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

# Include TypeScript compiler API so TypeScript files execute without external tools
COPY --from=builder /app/node_modules/typescript ./node_modules/typescript
COPY --from=builder /app/dist ./dist

EXPOSE 4000

CMD ["node", "dist/main"]
