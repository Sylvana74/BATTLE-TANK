import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    obtenerSesion,
    registrarAcciones,
    limpiarAcciones,
    accionesActivas,
    cerrarSesion
} from '../src/infraestructura/red/sesionRed.js';

test('la partida registrada tiene prioridad sobre las acciones de la sala', () => {
    cerrarSesion();

    const sala = { alRecibir: () => 'sala' };
    assert.equal(accionesActivas(sala), sala);

    const partida = { alRecibir: () => 'partida' };
    registrarAcciones(partida);
    assert.equal(accionesActivas(sala), partida);

    limpiarAcciones(partida);
    assert.equal(accionesActivas(sala), sala);

    cerrarSesion();
});

test('limpiarAcciones no pisa los manejadores de otra escena', () => {
    cerrarSesion();

    const primera = {};
    const segunda = {};
    registrarAcciones(primera);
    limpiarAcciones(segunda);

    assert.equal(obtenerSesion().acciones, primera);

    cerrarSesion();
});
