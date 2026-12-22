# ATLAS QUANT

Mathematics. Intelligence. Markets.

Plataforma de investigación cuantitativa para Forex y futuros. No ejecuta dinero real y no promete ganancias: cuando los modelos no superan al azar, lo dice.

## Arrancar

Con el paquete `ATLAS-QUANT.zip`: descomprímalo y abra `iniciar.bat` (Windows) o ejecute `bash iniciar.command` (Mac y Linux). Los datos quedan en la carpeta `AtlasQuant` de su usuario. Para crear el paquete desde el código: `bash empaquetar.sh`.

Con Docker:

    docker compose up --build

Sin Docker (Python 3.13 y Node 22):

    python3.13 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
    (cd frontend && npm ci && npm run build)
    (cd backend && ../.venv/bin/python -m atlas)

Abra http://127.0.0.1:8000 y cree la cuenta del propietario. Desde otro equipo, o con Docker, se pide un código que aparece en el registro del servidor. Las fuentes gratuitas se descargan solas en los primeros minutos.

Las claves se escriben en **Integraciones** (cifradas en el servidor). Nunca en el código.

## Pruebas

    cd backend && ../.venv/bin/pip install -r requirements-dev.txt && ../.venv/bin/python -m pytest -q
    node e2e/run.cjs flujos      # también: terminal, secciones. Requiere Playwright

Estado, decisiones y pendientes: [docs/MAESTRO.md](docs/MAESTRO.md).
