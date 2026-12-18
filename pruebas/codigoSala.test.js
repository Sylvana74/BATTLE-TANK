import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    LARGO_CODIGO,
    esCodigoSalaValido,
    generarCodigoSala,
    idPeerDeSala,
    normalizarCodigoSala
} from '../src/infraestructura/red/codigoSala.js';
import { normalizarServidoresIce, obtenerServidoresIce, olvidarServidoresIce, SERVIDORES_STUN } from '../src/infraestructura/red/servidoresIce.js';

test('los códigos generados son válidos y fáciles de dictar', () => {
    for (let i = 0; i < 200; i++) {
        const codigo = generarCodigoSala();
        assert.equal(codigo.length, LARGO_CODIGO);
        assert.ok(esCodigoSalaValido(codigo));
        assert.doesNotMatch(codigo, /[01OI]/);
    }
    assert.equal(generarCodigoSala(() => 0.9999999), '99999');
});

test('normalizar limpia espacios, guiones y minúsculas', () => {
    assert.equal(normalizarCodigoSala(' ab-c d e '), 'ABCDE');
    assert.equal(normalizarCodigoSala(null), '');
    assert.equal(esCodigoSalaValido('ABCD'), false);
    assert.equal(esCodigoSalaValido('ABCD0'), false);
});

test('el id del peer usa un prefijo propio del juego', () => {
    assert.equal(idPeerDeSala('ABCDE'), 'battle-tank-sala-abcde');
});

test('los servidores ICE vienen de /api/ice o caen en STUN', async () => {
    const turn = { urls: 'turn:ejemplo:3478', username: 'u', credential: 'c' };
    const conTurn = await obtenerServidoresIce(async () => ({
        ok: true,
        json: async () => ({ iceServers: [turn, null, { urls: 5 }] })
    }));
    assert.deepEqual(conTurn, [turn]);

    let pedidos = 0;
    const recordado = await obtenerServidoresIce(async () => {
        pedidos += 1;
        return { ok: false };
    });
    assert.deepEqual(recordado, [turn]);
    assert.equal(pedidos, 0);

    olvidarServidoresIce();
    const sinApi = await obtenerServidoresIce(async () => ({ ok: false }));
    assert.deepEqual(sinApi, [...SERVIDORES_STUN]);

    olvidarServidoresIce();
    const caido = await obtenerServidoresIce(async () => {
        throw new Error('sin red');
    });
    assert.deepEqual(caido, [...SERVIDORES_STUN]);

    assert.deepEqual(normalizarServidoresIce(null), []);
});

test('el 404 de /api/ice no reintenta y usa STUN directo', async () => {
    olvidarServidoresIce();
    let pedidos = 0;
    const pedir = async () => {
        pedidos += 1;
        return { ok: false, status: 404 };
    };

    const primero = await obtenerServidoresIce(pedir);
    const segundo = await obtenerServidoresIce(pedir);
    const tercero = await obtenerServidoresIce(pedir);

    assert.deepEqual(primero, [...SERVIDORES_STUN]);
    assert.deepEqual(segundo, [...SERVIDORES_STUN]);
    assert.deepEqual(tercero, [...SERVIDORES_STUN]);
    assert.equal(pedidos, 1);
    olvidarServidoresIce();
});

test('las llamadas simultáneas a /api/ice comparten una sola petición', async () => {
    olvidarServidoresIce();
    let pedidos = 0;
    const pedir = async () => {
        pedidos += 1;
        await new Promise((resolver) => setTimeout(resolver, 5));
        return { ok: false, status: 404 };
    };

    const resultados = await Promise.all([
        obtenerServidoresIce(pedir),
        obtenerServidoresIce(pedir),
        obtenerServidoresIce(pedir)
    ]);

    assert.equal(pedidos, 1);
    for (const resultado of resultados) {
        assert.deepEqual(resultado, [...SERVIDORES_STUN]);
    }
    olvidarServidoresIce();
});
