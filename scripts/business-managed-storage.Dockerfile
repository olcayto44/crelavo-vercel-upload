FROM node:22-alpine
WORKDIR /app
COPY scripts/business-managed-storage-acceptance.mjs ./
CMD ["node","business-managed-storage-acceptance.mjs"]
