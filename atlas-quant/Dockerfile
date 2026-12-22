FROM node:22-slim AS web
WORKDIR /w
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/* && useradd -m atlas && mkdir -p /data
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=web /w/dist /app/frontend/dist
# Compilación previa para procesadores genéricos: sin ella, un servidor pequeño tardaría minutos en el primer cálculo.
ENV NUMBA_CPU_NAME=generic
RUN python -m compileall -q atlas && ATLAS_DATA_DIR=/tmp/w python -m atlas.warm && rm -rf /tmp/w && chown -R atlas /app/backend
ENV ATLAS_DATA_DIR=/data ATLAS_HOST=0.0.0.0 HOME=/home/atlas
EXPOSE 8000
# Los discos de los alojamientos se montan a nombre de root: se ceden a "atlas" y el proceso baja de privilegios.
CMD ["sh", "-c", "chown -R atlas /data && exec setpriv --reuid=atlas --regid=atlas --init-groups python -m atlas"]
