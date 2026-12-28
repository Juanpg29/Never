import test from 'node:test';
import assert from 'node:assert/strict';
import { kilos, efecto } from '../web/js/nucleo/carga.js';
const normal = { armas: [{ id: 'pl7', tiros: 120 }, { id: 's2', tiros: 56 }] };
test('el equipo de partida casi no cambia nada', () => { const e = efecto(kilos(normal)); assert.ok(Math.abs(e.cansa - 1) < 0.05 && e.peso < 0.05, JSON.stringify(e)); });
test('gastar munición aligera y llevar a alguien pesa', () => { const v = kilos({ armas: [{ id: 'pl7' }, { id: 's2' }] }), t = kilos({ ...normal, traslada: true }); assert.ok(v < kilos(normal) && t > 45); const e = efecto(t); assert.ok(e.cansa > 1.4 && e.encorva > 0.12 && e.hunde > 0.02); });
test('ningún equipo elegible da ventaja apreciable al cansancio', () => { const L = []; for (const a of ['pl7', 'e4']) for (const b of ['s2', 'r6']) L.push(efecto(kilos({ armas: [{ id: a, tiros: 60 }, { id: b, tiros: 30 }] })).cansa); assert.ok(Math.max(...L) - Math.min(...L) < 0.06, L.join()); });
