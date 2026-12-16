import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    codificarDescripcion,
    decodificarDescripcion,
    tipoDeCodigo
} from '../src/infraestructura/red/senalizacion.js';

const OFERTA = { type: 'offer', sdp: 'v=0\r\no=- 1 1 IN IP4 0.0.0.0\r\n' };
const RESPUESTA = { type: 'answer', sdp: 'v=0\r\no=- 2 2 IN IP4 0.0.0.0\r\n' };

test('una oferta codificada se decodifica igual', () => {
    const codigo = codificarDescripcion(OFERTA);

    assert.equal(typeof codigo, 'string');
    assert.ok(codigo.length > 0);
    assert.deepEqual(decodificarDescripcion(codigo), OFERTA);
});

test('una respuesta codificada se decodifica igual', () => {
    assert.deepEqual(decodificarDescripcion(codificarDescripcion(RESPUESTA)), RESPUESTA);
});

test('codificarDescripcion rechaza descripciones inválidas', () => {
    assert.equal(codificarDescripcion(null), '');
    assert.equal(codificarDescripcion({}), '');
    assert.equal(codificarDescripcion({ type: 'prueba', sdp: 'v=0' }), '');
    assert.equal(codificarDescripcion({ type: 'offer', sdp: '' }), '');
    assert.equal(codificarDescripcion({ type: 'offer' }), '');
});

test('decodificarDescripcion rechaza textos inválidos', () => {
    assert.equal(decodificarDescripcion(''), null);
    assert.equal(decodificarDescripcion('   '), null);
    assert.equal(decodificarDescripcion(null), null);
    assert.equal(decodificarDescripcion('no-es-base64'), null);

    const sinSdp = btoa(JSON.stringify({ type: 'offer', sdp: '' }));
    assert.equal(decodificarDescripcion(sinSdp), null);

    const tipoInvalido = btoa(JSON.stringify({ type: 'prueba', sdp: 'v=0' }));
    assert.equal(decodificarDescripcion(tipoInvalido), null);
});

test('decodificarDescripcion tolera espacios y saltos de línea', () => {
    const codigo = codificarDescripcion(OFERTA);
    const conEspacios = `${codigo.slice(0, 10)}\n  ${codigo.slice(10)}`;

    assert.deepEqual(decodificarDescripcion(conEspacios), OFERTA);
});

test('tipoDeCodigo distingue oferta, respuesta e inválido', () => {
    assert.equal(tipoDeCodigo(codificarDescripcion(OFERTA)), 'offer');
    assert.equal(tipoDeCodigo(codificarDescripcion(RESPUESTA)), 'answer');
    assert.equal(tipoDeCodigo('basura'), null);
});
