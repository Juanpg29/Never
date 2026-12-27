-- Claves de servicios externos guardadas desde el panel del propietario. Siempre cifradas (AES-256-GCM).
CREATE TABLE vault ( key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL );
