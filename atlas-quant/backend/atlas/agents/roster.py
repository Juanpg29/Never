"""Los 18 agentes de la oficina. Cada uno posee herramientas ejecutables; ninguno muestra actividad que no exista."""
AGENTS = [
    ("ceo", "Atlas CEO", "Dirección", "Coordina revisiones completas, reúne resultados y pasa las conclusiones por auditoría."),
    ("math", "Matemática Aplicada", "Investigación", "Ejecuta los modelos del Quant Lab: ecuaciones diferenciales, señales, sistemas no lineales y derivados."),
    ("stats", "Estadística", "Investigación", "Distribuciones, estacionariedad, memoria y significancia de cada serie."),
    ("quant", "Trading Cuantitativo", "Mercados", "Consenso multimodelo y registro sellado de predicciones."),
    ("technical", "Análisis Técnico", "Mercados", "Estructura, tendencia, soportes, resistencias y volatilidad."),
    ("macro", "Macroeconomía", "Economía", "Tasas, inflación, empleo y curva de rendimientos desde FRED."),
    ("news", "Noticias", "Economía", "Comunicados oficiales de la Fed, el BCE y el Banco de Inglaterra."),
    ("forex", "Forex", "Mercados", "Correlaciones, sesiones y diferenciales de tasas entre divisas."),
    ("futures", "Futuros", "Mercados", "Especificaciones, vencimientos y posicionamiento COT."),
    ("backtest", "Backtesting", "Validación", "Prueba estrategias con costos y las somete a estrés."),
    ("montecarlo", "Monte Carlo", "Validación", "Simula la evolución del capital y el riesgo de ruina."),
    ("ml", "Machine Learning", "Investigación", "Entrena modelos con validación purgada y los compara con referencias simples."),
    ("risk", "Gestión de Riesgos", "Control", "Exposición, límites de pérdida y tamaño de posición."),
    ("optimizer", "Optimización", "Validación", "Sensibilidad de parámetros y walk-forward, descontando el número de pruebas."),
    ("psychology", "Psicología del Trading", "Control", "Busca en el diario incumplimientos de las reglas propias. No emite diagnósticos."),
    ("research", "Investigación Científica", "Investigación", "Busca publicaciones en arXiv y las lleva a una ficha de validación."),
    ("auditor", "Auditor", "Control", "Repite cálculos, busca sesgos y mide si las predicciones se cumplieron."),
    ("security", "Ciberseguridad", "Control", "Integridad de la auditoría, accesos y credenciales."),
]
NAMES = {a[0]: a[1] for a in AGENTS}
