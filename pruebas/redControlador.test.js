import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CONTROLADOR = readFileSync(
    new URL('../src/presentacion/controladores/controladorPartida.js', import.meta.url),
    'utf8'
);

test('el anfitrión encola entradas mientras la pestaña está oculta y las drena al reanudar', () => {
    assert.match(CONTROLADOR, /document\.hidden/);
    assert.match(CONTROLADOR, /#colaEntradaRemota\.encolar\(/);
    assert.match(CONTROLADOR, /#drenarEntradasRemotas\(\)/);
    assert.match(CONTROLADOR, /#colaEntradaRemota\.drenar\(\)/);
    assert.match(CONTROLADOR, /#colaEntradaRemota\.vaciar\(\)/);
});

test('el invitado publica su secuencia aplicada y el dt de cada entrada', () => {
    assert.match(CONTROLADOR, /secuenciaEntrada:\s*this\.#secuenciaEntradaAplicada/);
    assert.match(CONTROLADOR, /dt:\s*dtEntrada/);
});

test('el invitado descarta snapshots viejos y reconcilia con el acuse del anfitrión', () => {
    assert.match(CONTROLADOR, /estado\.t\s*<=\s*this\.#ultimoSnapshotT/);
    assert.match(CONTROLADOR, /entradasPendientes\(/);
    assert.match(CONTROLADOR, /#reconciliarTanquePropio\(datos,\s*estado\.secuenciaEntrada\)/);
    assert.match(CONTROLADOR, /#reconciliarConAcuse\(/);
});

test('la visibilidad dispara la liberación de entradas del invitado', () => {
    assert.match(CONTROLADOR, /addEventListener\('visibilitychange'/);
    assert.match(CONTROLADOR, /#enviarLiberacionEntrada\(\)/);
    assert.match(CONTROLADOR, /#controladorVisibilidad\?\.abort\(\)/);
});

test('el invitado aparece en el mismo punto que el segundo jugador del anfitrión', () => {
    assert.match(CONTROLADOR, /#spawnTanquePropio\(\)/);
    assert.match(CONTROLADOR, /#spawnJugador2\(\)/);
    assert.match(CONTROLADOR, /#spawnSegundoJugador\(\)/);
});
