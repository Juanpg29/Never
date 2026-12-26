# Biomecánica

La marcha no usa clips. Es una función de velocidad, longitud de pierna, cansancio, cojera y terreno en `nucleo/marcha.js`, contrastada con un sujeto de laboratorio (OpenSim gait2392) en `pruebas/biomecanica.test.js`.

## Reglas en uso

- **Apoyo**: cerca del 60 % del ciclo andando y menos del 40 % corriendo.
- **Pie fijo**: durante el apoyo la suela no se mueve respecto al suelo. La prueba falla si patina.
- **Pelvis**: baja lo que pide la pierna más comprometida y sube dos veces por ciclo.
- **Zancada**: escala con la raíz de la longitud de pierna (número de Froude). Una persona de 1,61 m da más pasos que una de 1,86 m a igual velocidad.
- **Equilibrio**: al recibir un impulso, el pie busca el punto de captura del péndulo invertido.
- **Mano**: el contacto se resuelve cerrando cada falange hasta tocar la superficie y se mide en milímetros.

## Estilo por persona

| Parámetro | Qué cambia | Rango |
|---|---|---|
| `cadencia` | pasos por segundo | 0,85 a 1,05 |
| `balanceo` | amplitud de brazos | 0,65 a 1,15 |
| `postura` | flexión de tronco y cuello | 0 a 0,6 |

## Cuándo no fiarse

Las curvas vienen de un solo sujeto sano. No representan a personas mayores ni con lesiones: esas variaciones son decisiones de juego.

## Fuentes

- Delp et al., 1990, y modelo gait2392 (CC BY 3.0): https://github.com/opensim-org/opensim-models
- Hof, 2008, punto de captura extrapolado: https://doi.org/10.1016/j.humov.2007.08.003
- Wu et al., 2005, ejes ISB: https://doi.org/10.1016/j.jbiomech.2004.05.042
