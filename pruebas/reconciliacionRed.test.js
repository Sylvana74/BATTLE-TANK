import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    calcularCorreccion,
    entradasPendientes,
    UMBRAL_SALTO_RED
} from '../src/dominio/servicios/reconciliacionRed.js';

test('el tanque del invitado se acerca de a poco a la posición del anfitrión', () => {
    const correccion = calcularCorreccion({ x: 100, y: 100 }, { x: 150, y: 100 }, { factor: 0.2 });
    assert.equal(correccion.salto, false);
    assert.equal(correccion.x, 110);
    assert.equal(correccion.error, 50);
});

test('si la diferencia es muy grande el tanque salta de una', () => {
    const correccion = calcularCorreccion({ x: 0, y: 0 }, { x: UMBRAL_SALTO_RED + 10, y: 0 });
    assert.equal(correccion.salto, true);
    assert.equal(correccion.x, UMBRAL_SALTO_RED + 10);
});

test('datos rotos no mueven el tanque', () => {
    assert.deepEqual(calcularCorreccion({ x: 5, y: 6 }, null), { x: 5, y: 6, salto: false, error: 0 });
});

test('entradasPendientes devuelve las entradas posteriores al acuse', () => {
    const buffer = [
        { secuencia: 1, dt: 0.03, entrada: { adelante: true } },
        { secuencia: 2, dt: 0.03, entrada: { adelante: true } },
        { secuencia: 3, dt: 0.03, entrada: { atras: true } }
    ];

    const { pendientes, cubre } = entradasPendientes(buffer, 2);
    assert.equal(cubre, true);
    assert.deepEqual(pendientes.map((item) => item.secuencia), [3]);
});

test('entradasPendientes incluye todo el buffer si el acuse es cero', () => {
    const buffer = [
        { secuencia: 1, dt: 0.03, entrada: { adelante: true } },
        { secuencia: 2, dt: 0.03, entrada: { adelante: true } }
    ];

    const { pendientes, cubre } = entradasPendientes(buffer, 0);
    assert.equal(cubre, true);
    assert.deepEqual(pendientes, buffer);
});

test('entradasPendientes avisa si faltan entradas intermedias', () => {
    const buffer = [
        { secuencia: 4, dt: 0.03, entrada: {} },
        { secuencia: 5, dt: 0.03, entrada: {} }
    ];

    assert.deepEqual(entradasPendientes(buffer, 2), {
        pendientes: buffer,
        cubre: false
    });
});

test('entradasPendientes sin acuse válido no tiene pendientes', () => {
    const buffer = [{ secuencia: 1, dt: 0.03, entrada: {} }];

    assert.deepEqual(entradasPendientes(buffer, undefined), { pendientes: [], cubre: true });
    assert.deepEqual(entradasPendientes(buffer, -1), { pendientes: [], cubre: true });
    assert.deepEqual(entradasPendientes(null, 3), { pendientes: [], cubre: true });
});
