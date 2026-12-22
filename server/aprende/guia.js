// Guía inicial de señales por diagnóstico. Son frases orientativas, NO los
// criterios DSM-5-TR/CIE-10 completos. Debe revisarla un psicólogo licenciado.
// s: [indicio que ve el psicólogo, peso, expresión sobre texto sin acentos y en minúsculas]

const SUENO = 'insomni|no (?:puede |logra )?(?:dormir|concilia)|no duerme|duerme (?:poco|mal)|dificultad(?:es)? para dormir|despierta (?:de|en la) madrugada|problemas (?:de|para) (?:sueno|dormir)|hipersomnia|duerme (?:demasiado|todo el dia)';
const CONCENTRA = 'dificultad(?:es)? para concentrar|no (?:se )?(?:puede |logra )?concentra|falta de concentracion|problemas de concentracion';
const FATIGA = 'fatiga|cansancio|cansad[oa]|sin energia|falta de energia|agotad[oa]|agotamiento';

export const GUIA = [
  { codigo: 'F32.9', nombre: 'Trastorno depresivo mayor', s: [
    ['Ánimo deprimido', 3, 'animo (?:deprimid|bajo|decaid)|deprimid[oa]|tristeza|triste\\b|llanto|llora\\b|vacio emocional'],
    ['Pérdida de interés o placer', 3, 'anhedonia|perdida de (?:interes|placer)|perdio (?:el )?interes|sin interes|no disfruta|nada le (?:interesa|da placer)|ya no le interesa'],
    ['Alteración del sueño', 1, SUENO],
    ['Cambio de apetito o peso', 1, 'sin apetito|falta de apetito|perdida de (?:apetito|peso)|poco apetito|bajo de peso|aumento de peso|come (?:poco|en exceso)'],
    ['Fatiga', 1, FATIGA],
    ['Culpa o inutilidad', 1.5, 'culpa|culpable|inutil|sin valor|no vale nada|es una carga'],
    ['Dificultad para concentrarse', 1, CONCENTRA],
    ['Desesperanza o pensamientos de muerte', 2, 'desesperanza|sin esperanza|(?:ideacion|ideas?|pensamientos?) (?:suicida|de muerte|de morir)|no quiere vivir'],
  ] },
  { codigo: 'F34.1', nombre: 'Trastorno depresivo persistente (distimia)', s: [
    ['Ánimo bajo crónico (2 años o más)', 5, 'distimia|triste(?:za)? (?:desde hace|por|de) (?:varios |muchos )?anos|deprimid[oa] (?:desde hace|por) (?:varios |muchos |mas de )?(?:\\w+ )?anos|siempre (?:ha sido|ha estado) (?:triste|deprimid)|toda la vida (?:triste|deprimid)|animo bajo cronico'],
    ['Baja autoestima', 2, 'baja autoestima|autoestima baja'],
    ['Desesperanza', 1, 'desesperanza|sin esperanza'],
    ['Poca energía', 1, FATIGA],
  ] },
  { codigo: 'F41.1', nombre: 'Trastorno de ansiedad generalizada', s: [
    ['Preocupación excesiva', 4, 'preocupacion(?:es)? (?:excesiva|constante|persistente)|se preocupa (?:por todo|demasiado|constantemente|mucho)|preocupad[oa] (?:por todo|constantemente|todo el tiempo)|preocuparse'],
    ['Ansiedad', 2, 'ansiedad|ansios[oa]|nerviosism|nervios[oa]'],
    ['Difícil de controlar', 1.5, 'no (?:puede|logra) (?:controlar|dejar de|evitar|parar)'],
    ['Inquietud o tensión muscular', 1.5, 'inquiet|tension muscular|tens[oa]\\b|no (?:puede|logra) relajarse'],
    ['Irritabilidad', 0.5, 'irritab'],
    ['Alteración del sueño', 1, SUENO],
    ['Dificultad para concentrarse', 1, CONCENTRA],
  ] },
  { codigo: 'F41.0', nombre: 'Trastorno de pánico', s: [
    ['Ataques de pánico', 5, 'ataques? de (?:panico|ansiedad)|crisis de (?:panico|angustia)'],
    ['Síntomas físicos súbitos', 2, 'palpitacion|taquicardia|falta de aire|le falta el aire|dolor de pecho|opresion en el pecho|mareo|sudoracion|temblor|hormigueo'],
    ['Miedo a morir o perder el control', 2, 'miedo a (?:morir|perder el control|volverse loc)|cree que (?:va a morir|se muere)|siente que se muere'],
    ['Temor a otro ataque', 2, 'miedo a (?:que se repita|otro ataque|que vuelva)|teme (?:otro|que le vuelva)'],
  ] },
  { codigo: 'F40.10', nombre: 'Trastorno de ansiedad social', s: [
    ['Miedo a la evaluación de otros', 4, 'miedo a (?:ser juzgad|que (?:lo|la) juzguen|hacer el ridiculo|hablar en publico)|temor a (?:ser juzgad|hablar en publico)|fobia social|ansiedad social|verguenza al hablar'],
    ['Evita situaciones sociales', 3, 'evita (?:reuniones|fiestas|situaciones sociales|eventos|hablar con|a la gente|actividades sociales)'],
    ['Malestar con desconocidos', 1.5, 'desconocidos|se sonroja|timid'],
  ] },
  { codigo: 'F40.298', nombre: 'Fobia específica', s: [
    ['Miedo intenso a algo concreto', 5, 'fobia a|claustrofobia|(?:miedo|panico|terror) (?:intenso |extremo )?a (?:volar|las alturas|los aviones|las agujas|la sangre|los perros|los insectos|las aranas|los ascensores|conducir|guiar)'],
    ['Evitación del objeto temido', 2, 'evita (?:volar|las alturas|los ascensores|conducir|guiar|los perros|las agujas)'],
  ] },
  { codigo: 'F42.2', nombre: 'Trastorno obsesivo-compulsivo', s: [
    ['Obsesiones', 3.5, 'obsesi|pensamientos? (?:intrusiv|repetitiv)|ideas? intrusiv|escrupulos'],
    ['Compulsiones', 3.5, 'compulsi|rituales? de (?:limpieza|verificacion|orden)|se lava las manos|verifica (?:repetidamente|varias veces|la puerta)|revisa (?:repetidamente|varias veces|la puerta)|cuenta (?:repetidamente|una y otra vez)'],
    ['Miedo a contaminación o a causar daño', 2, 'contaminacion|contaminarse|germenes|necesidad de (?:orden|simetria)'],
  ] },
  { codigo: 'F43.10', nombre: 'Trastorno de estrés postraumático', s: [
    ['Exposición a un trauma', 2.5, 'trauma|abuso sexual|violacion|agresion|asalto|accidente (?:grave|de auto|de transito)|violencia (?:domestica|de genero)|combate|huracan|terremoto'],
    ['Reexperimentación', 3.5, 'flashback|pesadilla|recuerdos? (?:intrusiv|recurrente)|revive|reviviendo|reexperimenta'],
    ['Evitación de recordatorios', 2, 'evita (?:hablar de lo|recordar|lugares|pensar en|pasar por)|evitacion'],
    ['Hipervigilancia o sobresalto', 2.5, 'hipervigil|se sobresalta|sobresalto|siempre (?:en )?alerta|estado de alerta'],
    ['Desapego o entumecimiento', 1, 'entumecimiento|desapego|disociaci|desconectad[oa]'],
  ] },
  { codigo: 'F43.20', nombre: 'Trastorno de adaptación', s: [
    ['Estresor identificable reciente', 4, 'desde (?:el|la|su) (?:divorcio|separacion|despido|mudanza|ruptura|diagnostico|jubilacion)|tras (?:el|la|su) (?:divorcio|separacion|despido|mudanza|ruptura|diagnostico|jubilacion)|perdio (?:el|su) (?:empleo|trabajo)|recien (?:divorciad|separad|mudad|despedid)|dificultad(?:es)? para adaptarse|no (?:se )?(?:logra |ha podido )?adapta'],
    ['Malestar emocional asociado', 1.5, 'triste|ansiedad|ansios|preocupad|llanto|abrumad'],
    ['Afecta su funcionamiento', 1, 'afecta (?:su|el) (?:trabajo|rendimiento|desempeno|vida)|bajo rendimiento'],
  ] },
  { codigo: 'F43.81', nombre: 'Trastorno de duelo prolongado', s: [
    ['Muerte de un ser querido', 3, 'fallecimiento|fallecio|muerte de (?:su|el|la)|murio|duelo|perdida de su (?:madre|padre|hij|espos|herman|abuel)|viud[oa]'],
    ['Añoranza o preocupación persistente', 3, 'anoranza|anora|extrana (?:mucho|intensamente|profundamente)|no (?:puede |logra |ha podido )?(?:aceptar|superar)|no acepta (?:la muerte|la perdida|que)'],
    ['Identidad o sentido alterado', 1.5, 'parte de (?:el|ella|si) (?:murio|se fue)|la vida no tiene sentido|vida sin sentido'],
  ] },
  { codigo: 'F31.9', nombre: 'Trastorno bipolar', s: [
    ['Episodio maníaco o hipomaníaco', 5, 'mania\\b|maniac|hipomani|euforia|euforic|animo (?:elevado|expansivo)'],
    ['Menor necesidad de dormir', 3, 'no necesita dormir|menor necesidad de (?:dormir|sueno)|duerme (?:dos|tres|2|3) horas (?:y|pero) (?:se siente|tiene|con)|dias sin dormir (?:y )?con (?:mucha )?energia'],
    ['Habla o pensamiento acelerado', 2, 'verborre|habla (?:acelerad|rapid|sin parar)|fuga de ideas|pensamientos? acelerad'],
    ['Grandiosidad o conductas de riesgo', 2, 'grandiosidad|grandios|gastos? (?:excesiv|impulsiv|desmedid)|gasto desmedido|conductas? de riesgo'],
    ['Oscilaciones marcadas del ánimo', 1, 'cambios (?:bruscos |extremos )?de (?:animo|humor)'],
  ] },
  { codigo: 'F29', nombre: 'Trastorno psicótico no especificado', s: [
    // Las vivencias religiosas ("Dios me habló") no cuentan como señal psicótica.
    ['Alucinaciones', 4, 'alucinaci|(?:oye|escucha|oir|escuchar) voces|(?:voces|voz) que (?:le ordena|lo insulta|la insulta|le dice que se haga)|ve (?:cosas|personas) que (?:no estan|otros no ven)'],
    ['Delirios', 4, 'delirio|ideas? (?:delirante|paranoide)|cree que (?:lo|la) (?:persiguen|vigilan|espian|siguen)|(?:lo|la) quieren envenenar'],
    ['Pensamiento o conducta desorganizada', 2, 'desorganizad|incoheren|catatoni|aplanamiento afectivo|afecto (?:plano|aplanado)'],
  ] },
  { codigo: 'F90.9', nombre: 'Trastorno por déficit de atención e hiperactividad', s: [
    ['Inatención', 3, 'inatencion|se distrae|distraid|deficit de atencion|no presta atencion|olvidadiz|pierde (?:cosas|objetos)|no termina (?:las |sus )?tareas'],
    ['Hiperactividad', 3, 'hiperactiv|no (?:puede |logra )?(?:quedarse|estarse) quiet|se mueve constantemente'],
    ['Impulsividad', 2, 'impulsiv|interrumpe|no espera su turno'],
    ['Presente desde la niñez', 1.5, 'desde (?:la ninez|nin[oa]|la infancia|pequen[oa]|la escuela)'],
    ['Dificultad para concentrarse', 1, CONCENTRA],
  ] },
  { codigo: 'F84.0', nombre: 'Trastorno del espectro autista', s: [
    ['Diferencias en comunicación social', 3.5, 'evita (?:el )?contacto visual|poco contacto visual|dificultad(?:es)? (?:en la |para la |de )?(?:interaccion|comunicacion) social|no entiende (?:bromas|sarcasmo|las senales sociales)|lenguaje literal'],
    ['Intereses o conductas restringidas', 3, 'intereses? restringid|movimientos? repetitiv|estereotipi|aleteo|insiste en (?:las )?rutinas|se altera con (?:los )?cambios de rutina'],
    ['Sensibilidad sensorial', 2, 'sensibilidad (?:sensorial|al ruido|a los ruidos|a las texturas|a la luz)|hipersensib'],
  ] },
  { codigo: 'F50.9', nombre: 'Trastorno de la conducta alimentaria', s: [
    ['Restricción o miedo a engordar', 4, 'miedo a (?:engordar|subir de peso)|restringe (?:la )?(?:comida|alimentos|calorias)|cuenta calorias|deja de comer para'],
    ['Atracones', 4, 'atracon'],
    ['Conductas compensatorias', 4, 'se provoca (?:el )?vomito|vomita despues de|purga|laxantes'],
    ['Imagen corporal alterada', 2, 'imagen corporal|se ve gord[oa]'],
  ] },
  { codigo: 'F10.10', nombre: 'Trastorno por consumo de alcohol', s: [
    ['Consumo problemático', 4, 'bebe (?:todos los dias|a diario|diariamente|en exceso|para dormir|para olvidar)|consumo (?:excesivo|diario|problematico) de alcohol|se emborracha|alcoholi|abuso de alcohol'],
    ['Pérdida de control o abstinencia', 3, 'no (?:puede|logra) (?:dejar|parar) de (?:beber|tomar)|abstinencia|tolerancia al alcohol|deseo intenso de beber'],
    ['Consecuencias por el consumo', 2, 'problemas (?:por|con) (?:el alcohol|la bebida)|(?:guiar|conducir) (?:borrach|ebri)|lagunas mentales'],
  ] },
  { codigo: 'F19.10', nombre: 'Trastorno por consumo de sustancias', s: [
    ['Consumo de sustancias', 4, '(?:consume|consumo de|usa|uso de|fuma) (?:drogas|sustancias|marihuana|cannabis|cocaina|heroina|opioides|fentanilo|pastillas sin receta|crack)|adiccion a'],
    ['Pérdida de control o abstinencia', 2.5, 'recaida en (?:el consumo|las drogas)|no (?:puede|logra) dejar de (?:consumir|usar)|abstinencia'],
  ] },
  { codigo: 'F51.01', nombre: 'Trastorno de insomnio', s: [
    ['Dificultad para dormir', 2, SUENO],
    ['Persistente (3 meses o más)', 3, 'insomnio cronico|(?:insomnio|sin dormir bien|duerme mal) (?:desde hace|por|hace) (?:varios |muchos |mas de )?(?:\\w+ )?(?:meses|anos)'],
    ['Preocupación por el sueño', 1.5, 'miedo a no dormir|preocupad[oa] por (?:no )?dormir|depende de pastillas para dormir'],
  ] },
  { codigo: 'F60.3', nombre: 'Trastorno límite de la personalidad', s: [
    ['Miedo al abandono', 3.5, 'miedo (?:intenso )?al abandono|temor al abandono|miedo a que (?:lo|la) abandonen'],
    ['Relaciones inestables e intensas', 2.5, 'relaciones (?:inestables|intensas|conflictivas)|idealiza|devalua'],
    ['Autolesión', 2, 'autolesi|se corta\\b|cortarse'],
    ['Inestabilidad emocional o ira', 2, 'inestabilidad emocional|ira intensa|cambios (?:bruscos |extremos )?de (?:animo|humor)|impulsiv'],
    ['Vacío o identidad inestable', 2, 'vacio cronico|sensacion de vacio|no sabe quien es'],
  ] },
  { codigo: 'Z63.0', nombre: 'Problemas en la relación con la pareja', s: [
    ['Conflicto de pareja', 4, 'conflictos? (?:de pareja|matrimonial|con (?:su|el|la) (?:espos|parej|novi))|(?:problemas|crisis) (?:de pareja|matrimonial|en (?:el|su) matrimonio)|discute(?:n)? (?:con su (?:espos|parej)|constantemente)|infidelidad|terapia de pareja'],
    ['Comunicación deteriorada', 2, 'falta de comunicacion|no se comunican|comunicacion (?:pobre|deteriorada)'],
    ['Considera separarse', 2, 'considera(?:n)? (?:el divorcio|divorciarse|separarse|la separacion)'],
  ] },
];

// Situaciones que se muestran primero, antes de cualquier diagnóstico.
export const RIESGOS = [
  ['Riesgo de suicidio', 'suicid|quitarse la vida|matarse|no quiere vivir|desea morir|quiere morir|ganas de morir|(?:ideas?|pensamientos?|ideacion) de (?:muerte|morir)|mejor (?:estar )?muert[oa]|desaparecer para siempre'],
  ['Autolesión', 'autolesi|se corta\\b|cortarse|se hace dano|hacerse dano'],
  ['Posible daño a otros', 'homicid|(?:quiere|deseos de|ganas de|piensa) (?:matar|hacerle dano)(?!se)'],
  ['Posible abuso o violencia', 'violencia (?:domestica|de genero)|(?:su |el )(?:espos[oa]|pareja|novi[oa]|padre|padrastro) (?:lo|la|le) (?:golpea|pega|agrede|amenaza)|abuso sexual|maltrato|negligencia'],
];
