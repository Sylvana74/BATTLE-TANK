import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Muro } from '../src/dominio/entidades/muro.js';

test('Muro permite sincronizar su estado activo desde la red', () => {
    const muro = new Muro({ x: 50, y: 80, radio: 30, vidaMaxima: 75 });

    assert.equal(muro.activo, true);
    muro.sincronizarActivo(false);
    assert.equal(muro.activo, false);
    assert.equal(muro.recibirDanio(10), false);
    assert.equal(muro.vidaActual, 75);

    muro.sincronizarActivo(true);
    assert.equal(muro.activo, true);
    assert.equal(muro.recibirDanio(75), true);
    assert.equal(muro.activo, false);

    assert.equal(muro.sincronizarActivo(0), undefined);
    assert.equal(muro.activo, false);
    muro.sincronizarActivo('activo');
    assert.equal(muro.activo, true);
});
