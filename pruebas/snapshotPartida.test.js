import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSnapshotPartida } from '../src/infraestructura/red/snapshotPartida.js';
import { esSnapshotValido } from '../src/infraestructura/red/protocoloRed.js';

test('el snapshot incluye la secuencia de entrada aplicada', () => {
    const snapshot = crearSnapshotPartida({ ahora: 1234, secuenciaEntrada: 7 });

    assert.equal(snapshot.t, 1234);
    assert.equal(snapshot.secuenciaEntrada, 7);
    assert.equal(esSnapshotValido(snapshot), true);
});

test('el snapshot sanea una secuencia de entrada inválida y usa cero por defecto', () => {
    assert.equal(crearSnapshotPartida({ ahora: 1 }).secuenciaEntrada, 0);
    assert.equal(crearSnapshotPartida({ ahora: 1, secuenciaEntrada: -3 }).secuenciaEntrada, 0);
    assert.equal(crearSnapshotPartida({ ahora: 1, secuenciaEntrada: 2.5 }).secuenciaEntrada, 0);
});
