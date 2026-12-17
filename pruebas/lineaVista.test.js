import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    distanciaPuntoSegmento,
    muroBloqueaSegmento,
    murosEnSegmento,
    hayLineaDeVista
} from '../src/dominio/servicios/lineaVista.js';

test('distanciaPuntoSegmento proyecta y recorta al segmento', () => {
    assert.equal(distanciaPuntoSegmento(5, 5, 0, 0, 10, 0), 5);
    assert.equal(distanciaPuntoSegmento(-5, 0, 0, 0, 10, 0), 5);
    assert.equal(distanciaPuntoSegmento(15, 0, 0, 0, 10, 0), 5);
    assert.equal(distanciaPuntoSegmento(0, 0, 0, 0, 0, 0), 0);
    assert.equal(distanciaPuntoSegmento(Number.NaN, 0, 0, 0, 10, 0), Infinity);
});

test('un muro tapa el segmento si su centro cae a menos de su radio', () => {
    const muro = { x: 5, y: 5, radio: 6 };

    assert.equal(muroBloqueaSegmento(muro, 0, 0, 10, 0), true);
    assert.equal(muroBloqueaSegmento({ ...muro, radio: 4 }, 0, 0, 10, 0), false);
    assert.equal(muroBloqueaSegmento({ ...muro, activo: false }, 0, 0, 10, 0), false);
    assert.equal(muroBloqueaSegmento(null, 0, 0, 10, 0), false);
});

test('murosEnSegmento ordena del más cercano al origen al más lejano', () => {
    const muros = [
        { x: 80, y: 0, radio: 10 },
        { x: 20, y: 0, radio: 10 },
        { x: 50, y: 20, radio: 1 }
    ];

    assert.deepEqual(
        murosEnSegmento(0, 0, 100, 0, muros).map((muro) => muro.x),
        [20, 80]
    );
});

test('hayLineaDeVista ignora muros inactivos y entradas inválidas', () => {
    const muro = { x: 50, y: 0, radio: 10 };

    assert.equal(hayLineaDeVista(0, 0, 100, 0, []), true);
    assert.equal(hayLineaDeVista(0, 0, 100, 0, [muro]), false);
    assert.equal(hayLineaDeVista(0, 0, 100, 0, [{ ...muro, activo: false }]), true);
    assert.equal(hayLineaDeVista(0, 0, 100, 0, [null, { x: Number.NaN, y: 0, radio: 10 }]), true);
});
