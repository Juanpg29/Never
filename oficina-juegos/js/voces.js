// Medido sobre las grabaciones: modelo local, tono y ecualización que acercan la voz de cada quien a la suya. m,r,eq: computadora; s2,r2,eq2: teléfono (un solo modelo).
export const VOCES = {
  camila: {"m":"es","s":1,"r":1.153,"eq":[-3.0,-3.0,-0.5,3.2,4.0,-0.6],"r2":1.153,"eq2":[-3.0,-3.0,-0.5,3.2,4.0,-0.6],"s2":1,"d":[1.99,0.78,2.58,1.45,2.84,2.59,2.44]},
  ivan: {"m":"es","s":0,"r":0.973,"eq":[-3.4,-4.0,-3.2,1.3,4.7,4.4],"r2":0.973,"eq2":[-3.4,-4.0,-3.2,1.3,4.7,4.4],"s2":0,"d":[2.26,1.06,3.16,1.79,2.97,2.01,2.09]},
  renata: {"m":"mx","s":null,"r":1.158,"eq":[0.5,-1.4,-1.3,0.0,-0.5,2.7],"r2":1.148,"eq2":[0.2,-2.4,-2.1,0.4,1.9,1.9],"s2":1,"d":[2.12,1.03,2.4,1.36,2.5,2.98,1.96]},
  oscar: {"m":"ald","s":null,"r":1.139,"eq":[2.3,-4.6,-5.2,0.1,6.4,1.0],"r2":1.2,"eq2":[1.8,-3.4,-4.0,1.3,4.9,-0.5],"s2":0,"d":[2.49,1.26,2.37,1.79,2.42,2.06,2.66]},
  dalia: {"m":"es","s":1,"r":1.003,"eq":[-0.2,-3.3,-2.2,-0.6,4.1,2.2],"r2":1.003,"eq2":[-0.2,-3.3,-2.2,-0.6,4.1,2.2],"s2":1,"d":[1.28,1.04,1.99,0.77,3.42,1.92,1.91]},
  hugo: {"m":"es","s":0,"r":0.905,"eq":[-1.2,-4.7,-4.7,-0.7,4.5,6.7],"r2":0.905,"eq2":[-1.2,-4.7,-4.7,-0.7,4.5,6.7],"s2":0,"d":[2.74,0.93,2.18,1.57,2.69,1.88,2.33]},
  marco: {"m":"ald","s":null,"r":1.167,"eq":[-1.3,-2.6,-1.9,0.0,1.1,4.6],"r2":1.2,"eq2":[-2.1,-1.4,-0.4,1.0,-0.1,3.0],"s2":0,"d":[1.94,0.87,2.2,1.73,2.82,1.31,1.9]},
  kiara: {"m":"mx","s":null,"r":1.2,"eq":[-1.7,-3.1,-1.3,3.8,3.8,-1.3],"r2":1.2,"eq2":[-1.9,-4.3,-2.1,4.7,6.1,-2.3],"s2":1,"d":[2.44,0.92,2.39,1.44,2.21,2.63,1.8]},
  teo: {"m":"ald","s":null,"r":1.188,"eq":[-0.1,-4.8,-1.6,2.9,5.0,-1.4],"r2":1.2,"eq2":[-1.0,-3.8,-0.1,3.9,4.1,-3.0],"s2":0,"d":[1.54,0.82,2.48,1.4,2.44,1.09,2.26]},
  sol: {"m":"es","s":1,"r":1.117,"eq":[-1.9,-3.4,-2.9,2.6,4.4,1.1],"r2":1.117,"eq2":[-1.9,-3.4,-2.9,2.6,4.4,1.1],"s2":1,"d":[2.57,1.0,1.56,1.3,2.51,2.83,1.8]},
  bastian: {"m":"ald","s":null,"r":0.998,"eq":[-1.2,-3.1,-1.6,-2.4,3.4,4.8],"r2":1.2,"eq2":[0.4,-1.9,-1.8,-1.0,0.9,3.4],"s2":0,"d":[1.9,0.89,1.51,1.67,2.52,1.8,2.27]},
  nadia: {"m":"mx","s":null,"r":0.965,"eq":[1.5,-0.8,-0.2,2.7,-0.3,-2.9],"r2":0.956,"eq2":[1.0,-1.6,-1.9,2.6,2.6,-2.7],"s2":1,"d":[2.34,1.03,2.25,0.97,2.38,2.44,2.1]},
  gael: {"m":"ald","s":null,"r":1.076,"eq":[-2.8,-3.3,-2.9,0.4,3.3,5.2],"r2":1.2,"eq2":[-2.4,-1.9,-2.4,1.7,1.4,3.8],"s2":0,"d":[2.43,0.87,2.04,1.63,2.25,2.5,2.42]},
  ines: {"m":"es","s":1,"r":1.086,"eq":[-2.2,-3.1,-3.2,2.2,3.5,2.8],"r2":1.086,"eq2":[-2.2,-3.1,-3.2,2.2,3.5,2.8],"s2":1,"d":[2.48,1.08,4.42,1.46,2.12,1.88,1.92]},
  ruben: {"m":"ald","s":null,"r":0.984,"eq":[0.5,-4.6,-2.9,-2.4,4.7,4.6],"r2":1.184,"eq2":[2.0,-3.4,-3.3,-1.0,2.2,3.4],"s2":0,"d":[2.63,0.95,1.94,2.0,1.96,2.48,2.42]},
  lucia: {"m":"mx","s":null,"r":1.2,"eq":[-0.1,-0.7,-2.2,-0.1,2.3,0.7],"r2":1.2,"eq2":[-0.2,-1.9,-2.9,0.8,4.7,-0.4],"s2":1,"d":[2.03,1.06,1.71,1.86,2.37,1.67,2.11]},
  dario: {"m":"ald","s":null,"r":1.111,"eq":[1.1,-3.0,-2.5,-2.4,2.7,4.1],"r2":1.2,"eq2":[0.9,-1.7,-1.6,-1.1,0.9,2.6],"s2":0,"d":[2.1,0.88,0.95,1.28,2.76,2.03,2.02]},
  amara: {"m":"es","s":1,"r":1.189,"eq":[-1.2,-1.9,-3.0,2.9,4.0,-0.9],"r2":1.189,"eq2":[-1.2,-1.9,-3.0,2.9,4.0,-0.9],"s2":1,"d":[2.2,1.06,2.39,1.7,3.67,1.95,1.88]},
  elias: {"m":"es","s":0,"r":1.184,"eq":[0.6,-3.8,-1.8,-0.4,3.2,2.2],"r2":1.184,"eq2":[0.6,-3.8,-1.8,-0.4,3.2,2.2],"s2":0,"d":[3.23,0.94,2.55,1.47,2.75,1.35,2.85]},
  vera: {"m":"mx","s":null,"r":1.074,"eq":[-1.1,-4.1,0.2,2.5,1.7,0.9],"r2":1.065,"eq2":[-1.6,-4.8,-1.3,2.3,4.7,0.7],"s2":1,"d":[2.38,1.0,2.41,1.16,1.9,2.86,2.18]},
  simon: {"m":"es","s":0,"r":1.15,"eq":[0.4,-0.2,-1.8,1.6,0.3,-0.2],"r2":1.15,"eq2":[0.4,-0.2,-1.8,1.6,0.3,-0.2],"s2":0,"d":[1.66,0.87,1.38,0.74,1.74,0.84,2.16]},
  pablo: {"m":"ald","s":null,"r":1.2,"eq":[-0.6,-3.6,-2.7,-0.2,2.5,4.9],"r2":1.2,"eq2":[-1.6,-2.6,-1.2,0.7,1.7,3.2],"s2":0,"d":[2.07,0.88,1.8,1.55,3.42,2.47,1.88]},
  joel: {"m":"ald","s":null,"r":1.09,"eq":[-1.5,-3.2,-4.8,0.6,4.2,4.7],"r2":1.2,"eq2":[-1.3,-1.7,-4.2,1.9,2.2,3.3],"s2":0,"d":[1.83,0.95,1.66,1.76,2.12,1.69,2.05]},
  greta: {"m":"es","s":1,"r":1.122,"eq":[-5.0,-4.0,-2.8,4.7,6.0,1.1],"r2":1.122,"eq2":[-5.0,-4.0,-2.8,4.7,6.0,1.1],"s2":1,"d":[2.25,0.82,1.88,0.94,2.39,1.65,1.97]},
  nico: {"m":"ald","s":null,"r":1.2,"eq":[-1.7,-3.1,-3.9,0.8,3.7,4.5],"r2":1.2,"eq2":[-2.7,-2.2,-2.4,1.7,2.9,2.8],"s2":0,"d":[2.13,0.96,2.25,1.49,2.03,1.87,1.73]}
};
export const FONEMAS = {"_":0,"^":1,"$":2," ":3,"!":4,"'":5,"(":6,")":7,",":8,"-":9,".":10,":":11,";":12,"?":13,"a":14,"b":15,"c":16,"d":17,"e":18,"f":19,"h":20,"i":21,"j":22,"k":23,"l":24,"m":25,"n":26,"o":27,"p":28,"q":29,"r":30,"s":31,"t":32,"u":33,"v":34,"w":35,"x":36,"y":37,"z":38,"æ":39,"ç":40,"ð":41,"ø":42,"ħ":43,"ŋ":44,"œ":45,"ǀ":46,"ǁ":47,"ǂ":48,"ǃ":49,"ɐ":50,"ɑ":51,"ɒ":52,"ɓ":53,"ɔ":54,"ɕ":55,"ɖ":56,"ɗ":57,"ɘ":58,"ə":59,"ɚ":60,"ɛ":61,"ɜ":62,"ɞ":63,"ɟ":64,"ɠ":65,"ɡ":66,"ɢ":67,"ɣ":68,"ɤ":69,"ɥ":70,"ɦ":71,"ɧ":72,"ɨ":73,"ɪ":74,"ɫ":75,"ɬ":76,"ɭ":77,"ɮ":78,"ɯ":79,"ɰ":80,"ɱ":81,"ɲ":82,"ɳ":83,"ɴ":84,"ɵ":85,"ɶ":86,"ɸ":87,"ɹ":88,"ɺ":89,"ɻ":90,"ɽ":91,"ɾ":92,"ʀ":93,"ʁ":94,"ʂ":95,"ʃ":96,"ʄ":97,"ʈ":98,"ʉ":99,"ʊ":100,"ʋ":101,"ʌ":102,"ʍ":103,"ʎ":104,"ʏ":105,"ʐ":106,"ʑ":107,"ʒ":108,"ʔ":109,"ʕ":110,"ʘ":111,"ʙ":112,"ʛ":113,"ʜ":114,"ʝ":115,"ʟ":116,"ʡ":117,"ʢ":118,"ʲ":119,"ˈ":120,"ˌ":121,"ː":122,"ˑ":123,"˞":124,"β":125,"θ":126,"χ":127,"ᵻ":128,"ⱱ":129,"0":130,"1":131,"2":132,"3":133,"4":134,"5":135,"6":136,"7":137,"8":138,"9":139,"̧":140,"̃":141,"̪":142,"̯":143,"̩":144,"ʰ":145,"ˤ":146,"ε":147,"↓":148,"#":149,"\"":150,"↑":151,"̺":152,"̻":153,"g":154,"ʦ":155,"X":156,"̝":157,"̊":158,"ɝ":159,"ʷ":160,"aɪ":161,"aʊ":162,"ɔɪ":163,"eɪ":164,"oʊ":165};
// Lo que dice cada grabación: 0 saludo, 1 me buscabas, 2 pensando, 3 anotado, 4 molestia, 5 gracias, 6 despedida
export const DICHO = {
  ivan: ['Ah, eres tú. Pasa.', '¿Me buscabas?', 'Mmm, espera. Déjame pensarlo.', 'Bien. Queda anotado.', 'No me cambies el plan a mitad de tarea, por favor.', 'Gracias. Se agradece.', 'Vuelvo a mi código. Nos vemos.'],
  renata: ['¡Hola! Ven, mira esto.', '¿Me buscabas?', 'A ver, a ver, déjame pensar.', 'Ya está, lo anoté.', '¡Así no puedo! Dame un momento.', 'Ay, gracias, qué lindo escuchar eso.', 'Me voy a lo mío, hablamos luego.'],
  oscar: ['Buenas. Qué gusto verte por aquí.', '¿Me necesitabas?', 'Vamos con calma. Déjame pensarlo.', 'Listo. Queda apuntado.', 'Con prisa no se lee bien una licencia.', 'Muchas gracias, muy amable.', 'Sigo con mis repositorios. Hasta luego.'],
  dalia: ['Hola. Dime.', '¿Me buscabas?', 'Espera, lo estoy pensando.', 'Anotado.', 'Eso no lo creo hasta que lo vea. Y deja de apurarme.', 'Gracias. En serio.', 'Voy a seguir probando. Chao.'],
  hugo: ['Vaya, llegas justo con la luz perfecta.', '¿Me buscabas?', 'Mmm. Déjame imaginarlo.', 'Hecho. Queda escrito.', 'Eso ha dolido. Dame un poco de silencio.', 'Gracias. Eso me llega.', 'Vuelvo a la oscuridad. Hasta pronto.'],
  marco: ['¡Epa, jefe! ¿Todo bien?', '¿Me buscabas?', 'Dame un segundo, que caliento motores.', 'Listo, ya está en el taller.', 'Si me empujas, freno. Así de fácil.', '¡Gracias, campeón!', 'Vuelvo a la pista. Nos vemos.'],
  kiara: ['¡Hola, hola! ¡Qué alegría verte!', '¿Me buscabas?', 'Uy, déjame pensarlo un segundito.', '¡Listo! Ya lo anoté.', 'Oye, eso no me gustó nada.', '¡Ay, gracias! Me alegraste el día.', '¡Me voy volando, nos vemos!'],
  teo: ['Hola. ¿Qué tal va todo?', '¿Me buscabas?', 'Mmm, déjame comparar dos opciones.', 'Perfecto, lo apunto.', 'No hace falta correr tanto, de verdad.', 'Gracias, hombre.', 'Bueno, sigo en lo mío. Hasta luego.'],
  sol: ['Hola. Rapidito, que estoy midiendo.', '¿Me buscabas?', 'A ver, dame un segundo.', 'Ya, anotado.', '¡No me apures! Te lo digo en la cara.', 'Gracias. Eso sí me gusta oírlo.', 'Sigo con mis números. Chao.'],
  bastian: ['Hola. ¿Viste qué luz hay hoy?', '¿Me buscabas?', 'Déjame mirarlo con calma.', 'Listo. Queda anotado.', 'Las cosas bellas no salen con prisa.', 'Gracias. De corazón.', 'Vuelvo a mi paisaje. Hasta luego.'],
  nadia: ['Hola. Llegas en buen momento.', '¿Me buscabas?', 'Un momento, lo estoy calculando.', 'Registrado.', 'Con esa presión no se piensa mejor.', 'Gracias. Significa mucho.', 'Vuelvo a mi órbita. Nos vemos.'],
  gael: ['¡Hola! Perdona, estaba en la luna.', '¿Me buscabas?', 'Eh, espera, que se me ocurre algo.', '¡Ya! Lo tengo apuntado.', 'Oye, un poco de paciencia, ¿no?', '¡Gracias! Me animas un montón.', 'Sigo flotando por aquí. ¡Nos vemos!'],
  ines: ['Hola, hola. Siéntate si quieres.', '¿Me buscabas?', 'Mmm. Eso ya lo he visto antes. Déjame pensar.', 'Listo, apuntado.', 'A mí las prisas ya no me impresionan.', 'Gracias, qué amable.', 'Vuelvo a lo mío. Hasta luego.'],
  ruben: ['¡Hola! ¿Pasa algo? ¿Falló algo?', '¿Me buscabas?', 'Espera, lo reviso en mi lista.', 'Anotado, punto por punto.', '¡Así me pones más nervioso!', 'Uf, gracias. Qué alivio.', 'Voy a revisarlo otra vez. Nos vemos.'],
  lucia: ['Hola. Qué bueno que pasaste.', '¿Me buscabas?', 'Déjame pensarlo un momento.', 'Ya está, lo dejé anotado.', 'Eso no me pareció justo, la verdad.', 'Gracias, de verdad.', 'Sigo dibujando. Hasta luego.'],
  dario: ['¡Hey! Dime, que voy corriendo.', '¿Me buscabas?', 'Dame un segundo.', 'Hecho, anotado.', 'Estoy ocupado. Una cosa a la vez.', '¡Gracias! Así da gusto.', 'Me voy, que tengo un salto a medias.'],
  amara: ['Hola. Ven, acércate.', '¿Me buscabas?', 'Espera, tengo que sentirlo en el cuerpo.', 'Listo, queda anotado.', 'No. Así no se mueve nadie, y así no se pide.', 'Gracias, me emociona.', 'Vuelvo a ensayar. Nos vemos.'],
  elias: ['¡Hola! Justo estaba leyendo algo buenísimo.', '¿Me buscabas?', 'Qué interesante. Déjame pensar.', 'Listo, lo guardo aquí.', 'Bueno, bueno, tampoco es para ponerse así.', '¡Muchas gracias!', 'Vuelvo a mis pestañas abiertas. Hasta luego.'],
  vera: ['¡Hola! ¿Vienes a romper algo conmigo?', '¿Me buscabas?', 'Mmm, déjame pensar una maldad.', 'Anotado, jefe.', 'Ay, no te pongas pesado.', 'Aw, gracias. Me vas a malcriar.', 'Me voy a romper cosas. ¡Chao!'],
  simon: ['Buenas. Adelante.', '¿Me buscabas?', 'Lo pienso un momento.', 'Anotado.', 'Menos ruido, por favor.', 'Gracias.', 'Vuelvo a los planos. Hasta luego.'],
  pablo: ['¡Buenas! ¿Listo para el partido?', '¿Me buscabas?', 'Espera, que estudio la jugada.', 'Listo, a la pizarra.', '¡Eso es falta! La física del balón no se toca.', '¡Gracias! Eso es un golazo.', 'Vuelvo a la cancha. Nos vemos.'],
  camila: ['¡Hola! Qué bueno verte por aquí.', '¿Me buscabas?', 'Mmm, déjame pensarlo un segundo.', 'Listo, ya lo anoté.', 'Oye, con tanta prisa esto no sale mejor.', 'Gracias, de verdad. Eso anima.', 'Bueno, sigo en lo mío. Nos vemos.'],
  joel: ['Hola. Dime en qué te ayudo.', '¿Me buscabas?', 'Déjame ver si eso conviene.', 'Decidido y anotado.', 'Eso no nos ayuda a vender nada.', 'Gracias, se aprecia.', 'Sigo buscando. Hasta luego.'],
  greta: ['Buenos días. Todo en orden por aquí.', '¿Me buscaba?', 'Un momento, reviso la jugada.', 'Queda en el acta.', 'Eso, señor, es tarjeta amarilla.', 'Muy amable, gracias.', 'Vuelvo a mi puesto. Hasta luego.'],
  nico: ['¡Qué hay! ¡Mira lo que me salió!', '¿Me buscabas?', 'Espera, espera, déjame pensar.', '¡Ya está! Anotado.', '¡Es que así no se puede, de verdad!', '¿En serio? ¡Gracias!', 'Me voy a seguir, ¡nos vemos!']
};
// Lo que se comentan entre compañeros mientras trabajan (con la voz local)
export const RUMOR = {
  codigo: ['¿Probaste en un teléfono viejo? Ahí se nota todo.', 'Prefiero borrar código que añadir más.', 'Déjame medirlo antes de opinar.', 'Si no baja de dieciséis milisegundos, no entra.'],
  anima: ['Fíjate en el pie: si resbala, se rompe la ilusión.', 'Le falta peso en la caída.', 'La cadera tiene que ir antes que el brazo.', 'Una pausa pequeña y ya parece vivo.'],
  github: ['Esa librería es buena, pero mira la licencia primero.', 'Encontré dos opciones. Me quedo con la más pequeña.', 'Si nadie la mantiene, no la traigo.', 'Gratis no siempre significa que se pueda vender.'],
  prueba: ['¿Lo probaste, o crees que funciona?', 'Vuelve a hacerlo, quiero verlo fallar otra vez.', 'Lo jugué de principio a fin y encontré un hueco.', 'Eso en la pantalla pequeña no se lee.'],
  arte: ['La luz está bien, le sobra un color.', 'Baja un poco el brillo, que respire la sombra.', 'Ese sonido llega tarde.', 'Mira cómo cae la tarde en esa pared.']
};
