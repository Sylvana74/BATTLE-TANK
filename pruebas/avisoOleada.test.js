import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    DURACION_AVISO_OLEADA_MS,
    crearDetectorAvisoOleada,
    esAvisoOleadaNuevo,
    esAvisoOleadaValido,
    formatearAvisoOleada
} from '../src/presentacion/vistas/avisoOleada.js';
import { traducir } from '../src/i18n/idioma.js';

test('los avisos de oleada válidos empiezan en la oleada 2 y tienen secuencia positiva', () => {
    assert.equal(DURACION_AVISO_OLEADA_MS, 2000);
    assert.equal(esAvisoOleadaValido({ secuencia: 1, oleada: 2 }), true);
    assert.equal(esAvisoOleadaValido({ secuencia: 3, oleada: 7 }), true);
    assert.equal(esAvisoOleadaValido({ secuencia: 1, oleada: 1 }), false);
    assert.equal(esAvisoOleadaValido({ secuencia: 0, oleada: 2 }), false);
    assert.equal(esAvisoOleadaValido({ secuencia: -1, oleada: 2 }), false);
    assert.equal(esAvisoOleadaValido({ secuencia: 1.5, oleada: 2 }), false);
    assert.equal(esAvisoOleadaValido({ secuencia: 1, oleada: '2' }), false);
    assert.equal(esAvisoOleadaValido(null), false);
    assert.equal(esAvisoOleadaValido('hola'), false);
});

test('el detector solo entrega eventos nuevos y descarta duplicados o viejos', () => {
    const detector = crearDetectorAvisoOleada();
    assert.equal(detector.ultimaSecuencia, 0);
    assert.equal(detector.observar(null), null);
    assert.equal(detector.observar({ secuencia: 1, oleada: 1 }), null);

    const entrada = { secuencia: 1, oleada: 2 };
    const primero = detector.observar(entrada);
    assert.deepEqual(primero, { secuencia: 1, oleada: 2 });
    assert.notEqual(primero, entrada);
    assert.equal(detector.ultimaSecuencia, 1);

    assert.equal(detector.observar({ secuencia: 1, oleada: 2 }), null);
    assert.equal(detector.observar({ secuencia: 1, oleada: 5 }), null);
    assert.equal(detector.ultimaSecuencia, 1);

    const tercero = detector.observar({ secuencia: 2, oleada: 3, extra: true });
    assert.deepEqual(tercero, { secuencia: 2, oleada: 3 });
    assert.equal(detector.ultimaSecuencia, 2);

    assert.equal(detector.observar({ secuencia: 1, oleada: 4 }), null);
    assert.equal(esAvisoOleadaNuevo(2, { secuencia: 3, oleada: 4 }), true);
    assert.equal(esAvisoOleadaNuevo(3, { secuencia: 3, oleada: 4 }), false);
    assert.equal(esAvisoOleadaNuevo(2, { secuencia: 3, oleada: 1 }), false);
});

test('formatearAvisoOleada traduce el banner y tolera entradas inválidas', () => {
    const es = (clave, params) => traducir(clave, 'es', params);
    const en = (clave, params) => traducir(clave, 'en', params);

    assert.equal(formatearAvisoOleada(3, es), 'OLEADA 3');
    assert.equal(formatearAvisoOleada(3, en), 'WAVE 3');
    assert.equal(formatearAvisoOleada(3), 'WAVE 3');
    assert.equal(formatearAvisoOleada(1, es), 'OLEADA 2');
    assert.equal(formatearAvisoOleada(Number.NaN), 'WAVE 2');
    assert.equal(formatearAvisoOleada(null), 'WAVE 2');
});
