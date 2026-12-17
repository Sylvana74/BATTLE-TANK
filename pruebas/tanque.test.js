import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tanque } from '../src/dominio/entidades/tanque.js';

test('el impacto reciente dura un segundo tras recibir daño efectivo', () => {
    const tanque = new Tanque({ x: 0, y: 0 });

    assert.equal(tanque.impactoReciente, false);

    tanque.recibirDanio(10);
    assert.equal(tanque.impactoReciente, true);

    // La simulación limita cada paso a 0.1 s.
    for (let paso = 0; paso < 9; paso += 1) {
        tanque.actualizar(0.1, {});
    }
    assert.equal(tanque.impactoReciente, true);

    for (let paso = 0; paso < 2; paso += 1) {
        tanque.actualizar(0.1, {});
    }
    assert.equal(tanque.impactoReciente, false);
});

test('el escudo anula el daño y no marca impacto reciente', () => {
    const tanque = new Tanque({ x: 0, y: 0 });

    tanque.activarEscudo(1);
    assert.equal(tanque.recibirDanio(30), false);
    assert.equal(tanque.impactoReciente, false);
    assert.equal(tanque.vidaActual, tanque.vidaMaxima);
});

test('revivir limpia la marca de impacto', () => {
    const tanque = new Tanque({ x: 0, y: 0 });

    tanque.recibirDanio(tanque.vidaMaxima);
    assert.equal(tanque.estaDestruido, true);

    tanque.revivir(10, 20);
    assert.equal(tanque.impactoReciente, false);
    assert.equal(tanque.vidaActual, tanque.vidaMaxima);
});
