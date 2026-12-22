FROM node:22-slim AS web
WORKDIR /w
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/* && useradd -m atlas && mkdir -p /data && chown atlas /data
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=atlas backend/ ./
COPY --from=web /w/dist /app/frontend/dist
ENV ATLAS_DATA_DIR=/data ATLAS_HOST=0.0.0.0
USER atlas
EXPOSE 8000
VOLUME /data
CMD ["python", "-m", "atlas"]
