import { crearChat } from './pista.js';
document.querySelector('#pista').replaceChildren(crearChat({ saludo: 'Hola, soy PiSta. Escribe tu problema de matemáticas y qué has intentado. ¿Con qué empezamos?' }));
