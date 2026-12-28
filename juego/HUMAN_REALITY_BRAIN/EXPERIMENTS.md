# Experimentos

Formato: hipótesis, prueba y resultado medido. Los fallidos están en `FAILED_EXPERIMENTS.md`.

| Hipótesis | Prueba | Resultado |
|---|---|---|
| Las 53 expresiones caben en el procesador si solo se guardan los vértices que se mueven | `Humano.deformar()` en navegador | Alrededor de 1 ms por cara de cerca en esta máquina; a más de 7 m no se calcula |
| Un cuerpo con piel, ropa y pelo cabe en pocas llamadas | Contador del motor en el laboratorio | 5 llamadas y entre 68 000 y 79 000 triángulos en primer plano, sombra incluida |
| Tela simulada una vez es mejor que tela en tiempo real en un teléfono | Simulación en Blender, resultado horneado | Pliegues sin coste por cuadro; no reacciona al gesto, solo al hueso |
| Una fábrica repetible evita editar mallas a mano | `persona.py` con la misma ficha dos veces | Con la caché, los ocho archivos salen idénticos. Sin ella, cara y piel son idénticas y la tela cambia un poco (11 799 contra 11 798 triángulos): la simulación no es exacta entre ejecuciones. Unos 2 minutos por persona |
| KTX2 reduce la memoria frente a WebP | Peso de archivos y memoria estimada | Unos 2 MB por persona en calidad media y 8 MB en alta |
| Los vecinos hacen creíble la zona sin entorpecer el combate | Caso H2 de `pruebas/escena.mjs` | Saludan, se refugian y detienen el disparo sin recibir daño |
| Una persona se puede pedir con una frase | `fabrica.mjs --id marta --describe "…"` en una carpeta vacía | 23 pasos hechos y 2 pendientes a propósito (evaluación y corrección). Destapó que faltaba crear la base común: corregido |
| Un crítico que no ve el código encuentra lo que el autor pasa por alto | Tres rondas con las mismas cámaras | De 38–47 a 50–57 sobre 100; halló el codo partido al caminar y los brazos fuera de ritmo |
| Adelantar el omóplato basta para que unos brazos más cortos alcancen el arma | Caso E3 | Desvío máximo de 78 mm a 0 mm en los cuatro equipos |
