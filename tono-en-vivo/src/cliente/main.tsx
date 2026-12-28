import '@fontsource-variable/archivo/wdth.css';
import { createRoot } from 'react-dom/client';
import './estilos.css';
import { Inicio } from './Inicio';
import { Lider } from './Lider';
import { Musico } from './Musico';

// Tres pantallas, tres direcciones. No hay service worker: nada recarga una presentación en curso.
const Pantalla = { '/lider': Lider, '/s': Musico }[location.pathname.replace(/\/+$/, '')] ?? Inicio;
createRoot(document.getElementById('raiz')!).render(<Pantalla />);
