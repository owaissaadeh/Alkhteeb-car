FROM node:22-slim
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
COPY apps/api/package.json apps/api/
RUN npm install --workspace apps/api --include-workspace-root=false
COPY apps/api apps/api
WORKDIR /app/apps/api
RUN npx prisma generate
CMD ["sh","-c","npx prisma migrate deploy && npx tsx src/index.ts"]
