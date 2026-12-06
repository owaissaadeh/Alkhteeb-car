FROM node:22-slim AS web
WORKDIR /app
COPY package.json ./
COPY apps/web/package.json apps/web/
RUN npm install --workspace apps/web --include-workspace-root=false
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM node:22-slim
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
COPY apps/api/package.json apps/api/
RUN npm install --workspace apps/api --include-workspace-root=false
COPY apps/api apps/api
COPY --from=web /app/apps/web/dist apps/web/dist
WORKDIR /app/apps/api
RUN npx prisma generate
ENV NODE_ENV=production
EXPOSE 3000
# الهجرات ثم إنشاء المالك (إن لم يوجد) ثم التشغيل
CMD ["sh","-c","npx prisma migrate deploy && npx tsx prisma/seed.ts && npx tsx src/index.ts"]
