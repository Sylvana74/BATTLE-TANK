import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    TOPE_ENEMIGOS_OLEADA,
    TOTAL_OLEADAS_SUPERVIVENCIA,
    objetivoEnemigosOleada,
    completarSpawns,
    extenderOleadas
} from '../src/dominio/servicios/escaladoOleadas.js';

test('supervivencia individual escala 5 / 8 / 11', () => {
    assert.equal(objetivoEnemigosOleada(1, 1), 5);
    assert.equal(objetivoEnemigosOleada(2, 1), 8);
    assert.equal(objetivoEnemigosOleada(3, 1), 11);
});

test('co-op escala 8 / 12 / 16', () => {
    assert.equal(objetivoEnemigosOleada(1, 2), 8);
    assert.equal(objetivoEnemigosOleada(2, 2), 12);
    assert.equal(objetivoEnemigosOleada(3, 2), 16);
});

test('el objetivo tiene tope y sanea oleadas inválidas', () => {
    assert.equal(objetivoEnemigosOleada(9, 1), 11);
    assert.equal(objetivoEnemigosOleada(9, 2), TOPE_ENEMIGOS_OLEADA);
    assert.equal(objetivoEnemigosOleada(0, 1), 5);
    assert.equal(objetivoEnemigosOleada(Number.NaN, 1), 5);
});

test('completarSpawns conserva las definiciones originales', () => {
    const originales = [{ x: 10, y: 20, angulo: 90 }];
    const resultado = completarSpawns(originales, {
        objetivo: 1,
        puntosSpawn: [{ x: 30, y: 40 }]
    });

    assert.deepEqual(resultado, [{ x: 10, y: 20, angulo: 90 }]);
    // No muta la entrada.
    assert.deepEqual(originales, [{ x: 10, y: 20, angulo: 90 }]);
});

test('completarSpawns usa el pool del nivel sin repetir puntos', () => {
    const pool = [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
        { x: 30, y: 40 }, // repetido
        { x: 50, y: 60 }
    ];

    const resultado = completarSpawns([{ x: 10, y: 20 }], {
        objetivo: 3,
        puntosSpawn: pool
    });

    assert.equal(resultado.length, 3);
    assert.deepEqual(resultado.map((p) => `${p.x}:${p.y}`), ['10:20', '30:40', '50:60']);
});

test('completarSpawns pide variantes cuando el pool se agota', () => {
    const generadas = [];
    const resultado = completarSpawns([{ x: 0, y: 0 }], {
        objetivo: 4,
        puntosSpawn: [{ x: 1, y: 1 }],
        crearVariante: (listaActual) => {
            const punto = { x: 100 + generadas.length, y: 200 + listaActual.length };
            generadas.push(punto);
            return punto;
        }
    });

    assert.equal(resultado.length, 4);
    assert.equal(generadas.length, 2);
    assert.deepEqual(resultado, [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 100, y: 202 },
        { x: 101, y: 203 }
    ]);
});

test('completarSpawns no supera el tope ni el objetivo', () => {
    const pool = Array.from({ length: 30 }, (_, indice) => ({ x: indice, y: indice }));

    const alTope = completarSpawns([], { objetivo: 99, puntosSpawn: pool });
    assert.equal(alTope.length, TOPE_ENEMIGOS_OLEADA);

    const corto = completarSpawns([], { objetivo: 2, puntosSpawn: pool });
    assert.equal(corto.length, 2);
});

test('completarSpawns tolera variantes nulas o inválidas', () => {
    let intentos = 0;
    const resultado = completarSpawns([], {
        objetivo: 3,
        crearVariante: () => {
            intentos += 1;
            if (intentos === 1) {
                return null;
            }
            if (intentos === 2) {
                return { x: Number.NaN, y: 0 };
            }
            return { x: 7, y: 8 };
        }
    });

    assert.deepEqual(resultado, [{ x: 7, y: 8 }]);
});

test('extenderOleadas repite el diseño hasta el total sin mutar la entrada', () => {
    const original = [
        { enemigos: [{ x: 1, y: 2 }] },
        { enemigos: [{ x: 3, y: 4 }] }
    ];

    const extendidas = extenderOleadas(original, 5);

    assert.equal(extendidas.length, 5);
    assert.deepEqual(extendidas.map((oleada) => oleada.enemigos[0].x), [1, 3, 1, 3, 1]);
    assert.notEqual(extendidas[0], original[0]);
    assert.notEqual(extendidas[0].enemigos[0], original[0].enemigos[0]);
    assert.deepEqual(original, [
        { enemigos: [{ x: 1, y: 2 }] },
        { enemigos: [{ x: 3, y: 4 }] }
    ]);
});

test('extenderOleadas usa diez oleadas por defecto y filtra entradas inválidas', () => {
    assert.equal(
        extenderOleadas([{ enemigos: [{ x: 1, y: 1 }] }]).length,
        TOTAL_OLEADAS_SUPERVIVENCIA
    );
    assert.deepEqual(extenderOleadas([]), []);
    assert.deepEqual(extenderOleadas(null), []);
    assert.deepEqual(extenderOleadas([{ enemigos: [] }, null]), []);
});

test('extenderOleadas recorta cuando el nivel ya supera el total', () => {
    const oleadas = Array.from({ length: 4 }, (_, indice) => ({
        enemigos: [{ x: indice, y: 0 }]
    }));

    assert.equal(extenderOleadas(oleadas, 2).length, 2);
});
