# Modelos matemáticos

| Problema | Modelo | Código |
|---|---|---|
| Identidad facial con medidas dadas | mínimos cuadrados regularizados sobre 100 ejes | `cara.py` `coeficientes` |
| Rareza de una cara | distancia de Mahalanobis / √n | `cara.py` |
| Centro del ojo | ajuste lineal de esfera: `2p·c + d = |p|²` | `persona.py` `esfera` |
| Deformación | mezcla lineal de cuatro huesos y su inversa por vértice | `ajuste.py` |
| Equipo | distancias con signo, unión suave y *surface nets* | `equipo.py`, `base.py` |
| Tela | muelles con integración implícita (Blender) | `ropa.py` |
| Horneado | proyección de normales y base tangente por derivadas de uv | `vestir.py` |
| Arrugas dinámicas | cociente de áreas de triángulo respecto al reposo | `humano.js` `deformar` |
| Piel | Lambert envuelto normalizado por canal y dos lóbulos GGX | `humano.js` `RE_Piel` |
| Pelo | dos lóbulos a lo largo de la tangente | `humano.js` `RE_Pelo` |
| Iris | refracción de Snell sobre córnea esférica | `humano.js` `globos` |
| Mirada | duración lineal de sacudida, `21 + 2,2·grados` ms | `facs.js` |
| Sudor, agua, rubor | relajación exponencial de primer orden | `capas.js` |
| Equilibrio | péndulo invertido y punto de captura | `marcha.js` |
| Simplificación | cuadráticas de error con pesos por atributo | `empaquetar.mjs` |

## Esfera del ojo

La media de los puntos visibles de la esclerótica no es el centro del globo: solo se ve la parte delantera. El ajuste usa que todos los puntos cumplen `|p − c|² = r²`, que es lineal en `c` y en `r² − |c|²`.
