import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordenarJugadoresRemotos } from '../src/infraestructura/red/mapeoJugadores.js';

test('el anfitrión conserva el orden y el invitado lo invierte', () => {
    const jugadores = [{ id: 'local' }, { id: 'remoto' }];

    assert.deepEqual(ordenarJugadoresRemotos(jugadores, 'host'), jugadores);
    assert.deepEqual(ordenarJugadoresRemotos(jugadores, 'invitado'), [
        { id: 'remoto' },
        { id: 'local' }
    ]);
});

test('con menos de dos jugadores no invierte y filtra nulos', () => {
    assert.deepEqual(ordenarJugadoresRemotos([{ id: 'a' }], 'invitado'), [{ id: 'a' }]);
    assert.deepEqual(ordenarJugadoresRemotos([null, { id: 'a' }], 'invitado'), [{ id: 'a' }]);
    assert.deepEqual(ordenarJugadoresRemotos(null, 'invitado'), []);
});

test('con más de dos jugadores conserva el resto del orden', () => {
    const lista = [{ id: 1 }, { id: 2 }, { id: 3 }];

    assert.deepEqual(ordenarJugadoresRemotos(lista, 'invitado'), [
        { id: 2 },
        { id: 1 },
        { id: 3 }
    ]);
});
