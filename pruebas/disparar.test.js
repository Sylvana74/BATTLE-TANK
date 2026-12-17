import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Disparar, MAXIMO_DISPAROS_RAFAGA } from '../src/aplicacion/casosDeUso/disparar.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';
import { Arma } from '../src/dominio/valor/arma.js';

function crear() {
    const tanque = new Tanque({
        x: 0,
        y: 0,
        id: 'jugador',
        arma: new Arma({ municionMaxima: 10 })
    });

    return { tanque, disparar: new Disparar({ tanque }) };
}

test('la ráfaga de dos consume un disparo y abre en abanico simétrico', () => {
    const { tanque, disparar } = crear();

    const balas = disparar.ejecutarRafaga(
        { disparar: true },
        { cantidad: 2, dispersion: 10 }
    );

    assert.equal(balas.length, 2);
    assert.equal(tanque.arma.municionActual, 9);
    assert.deepEqual(balas.map((bala) => bala.angulo), [355, 5]);
});

test('la ráfaga de tres centra el disparo original', () => {
    const { disparar } = crear();

    const balas = disparar.ejecutarRafaga(
        { disparar: true },
        { cantidad: 3, dispersion: 12 }
    );

    assert.deepEqual(balas.map((bala) => bala.angulo), [348, 0, 12]);
});

test('la ráfaga acota la cantidad y no dispara sin balas o sin intención', () => {
    const { tanque, disparar } = crear();

    const enorme = disparar.ejecutarRafaga({ disparar: true }, { cantidad: 99 });
    assert.equal(enorme.length, MAXIMO_DISPAROS_RAFAGA);

    assert.deepEqual(disparar.ejecutarRafaga({ disparar: false }), []);

    tanque.arma.ajustarMunicion(0);
    assert.deepEqual(disparar.ejecutarRafaga({ disparar: true }, { cantidad: 3 }), []);
});

test('el disparo triple del power-up sigue generando tres balas', () => {
    const { tanque, disparar } = crear();

    tanque.arma.activarDisparoTriple(5);
    const balas = disparar.ejecutarSalva({ disparar: true });

    assert.equal(balas.length, 3);
    assert.deepEqual(balas.map((bala) => bala.angulo), [0, 350, 10]);
});
