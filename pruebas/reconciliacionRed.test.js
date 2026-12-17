import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    calcularCorreccion,
    factorSuavizado,
    FACTOR_CORRECCION_RED,
    UMBRAL_SALTO_RED
} from '../src/dominio/servicios/reconciliacionRed.js';

test('factorSuavizado crece con dt y queda acotado', () => {
    assert.equal(factorSuavizado(0), 0);
    assert.equal(factorSuavizado(-1), 0);
    assert.equal(factorSuavizado(Number.NaN), 0);

    const corto = factorSuavizado(0.016);
    const largo = factorSuavizado(0.05);

    assert.ok(corto > 0 && corto < 1);
    assert.ok(largo > corto);
    // El dt se limita a 0.1 s: un frame gigante no salta de golpe.
    assert.ok(factorSuavizado(5) <= 1);
    assert.equal(factorSuavizado(0.016), factorSuavizado(0.016));
});

test('calcularCorreccion acerca una fracción cuando el error es chico', () => {
    const correccion = calcularCorreccion(
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { factor: 0.2, umbral: 160 }
    );

    assert.equal(correccion.salto, false);
    assert.equal(correccion.error, 100);
    assert.ok(Math.abs(correccion.x - 20) < 1e-9);
    assert.equal(correccion.y, 0);
});

test('calcularCorreccion salta directo cuando el error supera el umbral', () => {
    const correccion = calcularCorreccion(
        { x: 0, y: 0 },
        { x: UMBRAL_SALTO_RED + 1, y: 0 }
    );

    assert.equal(correccion.salto, true);
    assert.equal(correccion.x, UMBRAL_SALTO_RED + 1);
    assert.equal(correccion.y, 0);
});

test('calcularCorreccion tolera entradas inválidas y acota el factor', () => {
    assert.deepEqual(calcularCorreccion(null, null), {
        x: 0,
        y: 0,
        salto: false,
        error: 0
    });

    assert.deepEqual(calcularCorreccion({ x: 10, y: 20 }, { x: Number.NaN, y: 0 }), {
        x: 10,
        y: 20,
        salto: false,
        error: 0
    });

    const completo = calcularCorreccion({ x: 0, y: 0 }, { x: 10, y: 0 }, { factor: 5 });
    assert.equal(completo.x, 10);
    assert.equal(FACTOR_CORRECCION_RED, 0.2);
});
