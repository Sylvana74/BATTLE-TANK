import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    SERVIDORES_ICE_POR_DEFECTO,
    TIEMPO_MAXIMO_ICE_MS,
    normalizarUrlsIce,
    normalizarServidoresIce,
    obtenerServidoresIce
} from '../src/infraestructura/red/configuracionIce.js';

test('sin configuración se usa el STUN por defecto', () => {
    assert.deepEqual(obtenerServidoresIce({}), SERVIDORES_ICE_POR_DEFECTO);
    assert.equal(TIEMPO_MAXIMO_ICE_MS >= 10000, true);
});

test('normaliza URLs: recorta, descarta inválidas y no repite', () => {
    assert.deepEqual(
        normalizarUrlsIce([' stun:a:1', 'stun:a:1', '', null, 42, 'turn:b:2']),
        ['stun:a:1', 'turn:b:2']
    );
    assert.deepEqual(normalizarUrlsIce('stun:unico:1'), ['stun:unico:1']);
    assert.deepEqual(normalizarUrlsIce([]), []);
});

test('acepta TURN con credenciales y urls múltiples', () => {
    const entrada = [
        {
            urls: ['turn:relay:3478', 'turn:relay:3478?transport=tcp'],
            username: 'usuario',
            credential: 'clave'
        }
    ];

    const [servidor] = normalizarServidoresIce(entrada);

    assert.deepEqual(servidor.urls, [
        'turn:relay:3478',
        'turn:relay:3478?transport=tcp'
    ]);
    assert.equal(servidor.username, 'usuario');
    assert.equal(servidor.credential, 'clave');
    // No muta la entrada.
    assert.deepEqual(entrada[0].urls, [
        'turn:relay:3478',
        'turn:relay:3478?transport=tcp'
    ]);
});

test('descarta entradas inválidas y cae al STUN por defecto', () => {
    assert.deepEqual(normalizarServidoresIce(null), SERVIDORES_ICE_POR_DEFECTO);
    assert.deepEqual(normalizarServidoresIce([]), SERVIDORES_ICE_POR_DEFECTO);
    assert.deepEqual(
        normalizarServidoresIce([null, {}, { urls: 42 }, { urls: '' }]),
        SERVIDORES_ICE_POR_DEFECTO
    );
});

test('obtenerServidoresIce lee la configuración global', () => {
    const global = {
        BATTLE_TANK_ICE_SERVERS: [
            { urls: 'stun:propio:1' },
            { urls: 'turn:propio:2', username: 'u', credential: 'c' }
        ]
    };

    const servidores = obtenerServidoresIce(global);
    assert.equal(servidores.length, 2);
    assert.equal(servidores[0].urls, 'stun:propio:1');
    assert.equal(servidores[1].urls, 'turn:propio:2');
});
