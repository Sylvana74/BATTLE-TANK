import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    crearEnlaceSala,
    esCodigoSalaValido,
    generarCodigoSala,
    normalizarCodigoSala,
    LONGITUD_CODIGO_SALA
} from '../src/infraestructura/red/codigoSala.js';

test('generarCodigoSala produce un código válido de la longitud esperada', () => {
    const valores = [0, 0.1, 0.25, 0.5, 0.75, 0.999];
    let indice = 0;

    const codigo = generarCodigoSala(() => valores[indice++ % valores.length]);

    assert.equal(codigo.length, LONGITUD_CODIGO_SALA);
    assert.equal(esCodigoSalaValido(codigo), true);
});

test('generarCodigoSala es determinista con el azar inyectado', () => {
    const azar = () => 0.5;
    assert.equal(generarCodigoSala(azar), generarCodigoSala(azar));
});

test('generarCodigoSala tolera un azar inválido sin salirse del alfabeto', () => {
    const codigo = generarCodigoSala(() => Number.NaN);
    assert.equal(codigo.length, LONGITUD_CODIGO_SALA);
    assert.equal(esCodigoSalaValido(codigo), true);
});

test('normalizarCodigoSala pasa a mayúsculas y saca espacios, guiones y guiones bajos', () => {
    assert.equal(normalizarCodigoSala(' ab-cd_ef '), 'ABCDEF');
    assert.equal(normalizarCodigoSala('tank 42'), 'TANK42');
    assert.equal(normalizarCodigoSala(null), '');
    assert.equal(normalizarCodigoSala(42), '');
});

test('esCodigoSalaValido rechaza códigos ambiguos o de otra longitud', () => {
    assert.equal(esCodigoSalaValido('ABCDEF'), true);
    assert.equal(esCodigoSalaValido('TANK42'), true);
    assert.equal(esCodigoSalaValido('ABCDE'), false);
    assert.equal(esCodigoSalaValido('ABCDEFG'), false);
    assert.equal(esCodigoSalaValido('ABCDE0'), false);
    assert.equal(esCodigoSalaValido('ABCDEI'), false);
    assert.equal(esCodigoSalaValido('ABCDEO'), false);
    assert.equal(esCodigoSalaValido('abcdef'), false);
    assert.equal(esCodigoSalaValido(''), false);
    assert.equal(esCodigoSalaValido(null), false);
});

test('crearEnlaceSala arma el link con el código y conserva la URL base', () => {
    assert.equal(
        crearEnlaceSala('TANK42', 'https://juego.example/index.html?x=1'),
        'https://juego.example/index.html?x=1&sala=TANK42'
    );
});

test('crearEnlaceSala deja la URL intacta si el código no es válido', () => {
    assert.equal(
        crearEnlaceSala('malo', 'https://juego.example/index.html'),
        'https://juego.example/index.html'
    );
    assert.equal(crearEnlaceSala('TANK42', 'no-es-una-url'), 'no-es-una-url');
});
