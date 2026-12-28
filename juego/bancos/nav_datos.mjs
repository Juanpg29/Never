// 1º: exporta el mapa. Luego: npm i --no-save recast-navigation && node bancos/nav_recast.mjs
import { abrir } from '../pruebas/nav.mjs'; import fs from 'node:fs'; const {p,cerrar}=await abrir();
fs.writeFileSync(new URL('nav.json',import.meta.url),JSON.stringify(await p.evaluate(()=>{const m=__juego.j.mundo,r=m.rejilla,N=100,L=r.medio*2,h=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)h.push(+m.suelo(i/N*L-L/2,j/N*L-L/2).toFixed(3));return{n:r.n,celda:r.celda,L,N,h,b:[...r.b].join(''),cajas:m.cajas.filter(c=>c.activa!==false&&!c.puerta&&!c.lampara).map(c=>[c.x0,c.y0,c.z0,c.x1,c.y1,c.z1]),arboles:m.arboles.map(a=>[a.x,a.z])}})));
await cerrar();process.exit(0)
