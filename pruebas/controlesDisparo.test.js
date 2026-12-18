import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PulsadorDisparo } from '../src/dominio/servicios/pulsadorDisparo.js';
import {
    apuntadoPorDefecto,
    normalizarModoApuntado,
    puntoEnAngulo
} from '../src/dominio/servicios/modoApuntado.js';
import { guardarApuntado, leerApuntadoGuardado } from '../src/infraestructura/adaptadores/preferenciaApuntado.js';
import { normalizarEntrada } from '../src/infraestructura/red/protocoloRed.js';

function almacenFalso() {
    const datos = new Map();
    return {
        getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
        setItem: (clave, valor) => datos.set(clave, String(valor))
    };
}

test('un toque rápido del botón dispara aunque se suelte antes del siguiente cuadro', () => {
    const pulsador = new PulsadorDisparo({ ventana: 0.2 });
    pulsador.presionar();
    pulsador.soltar();
    assert.equal(pulsador.estado(0.016), true);
    pulsador.confirmar();
    assert.equal(pulsador.estado(0.016), false);
});

test('el toque pendiente espera a que el arma esté lista, pero no para siempre', () => {
    const pulsador = new PulsadorDisparo({ ventana: 0.2 });
    pulsador.presionar();
    pulsador.soltar();
    assert.equal(pulsador.estado(0.1), true);
    assert.equal(pulsador.estado(0.1), true);
    assert.equal(pulsador.estado(0.1), false);
});

test('mantener apretado sigue disparando', () => {
    const pulsador = new PulsadorDisparo();
    pulsador.presionar();
    for (let i = 0; i < 30; i++) {
        assert.equal(pulsador.estado(0.05), true);
        pulsador.confirmar();
    }
    pulsador.soltar();
    assert.equal(pulsador.estado(0.05), false);
});

test('una tecla tocada un solo cuadro también deja un tiro pendiente', () => {
    const pulsador = new PulsadorDisparo({ ventana: 0.2 });
    assert.equal(pulsador.estado(0.016, true), true);
    assert.equal(pulsador.estado(0.016, false), true);
    pulsador.confirmar();
    assert.equal(pulsador.estado(0.016, false), false);
});

test('el apuntado es automático en pantallas táctiles y manual en PC', () => {
    assert.equal(apuntadoPorDefecto(true), 'auto');
    assert.equal(apuntadoPorDefecto(false), 'manual');
    assert.equal(normalizarModoApuntado('cualquiera', true), 'auto');
    assert.equal(normalizarModoApuntado('manual', true), 'manual');

    const almacen = almacenFalso();
    assert.equal(leerApuntadoGuardado(almacen, true), 'auto');
    guardarApuntado('manual', almacen, true);
    assert.equal(leerApuntadoGuardado(almacen, true), 'manual');
});

test('el ángulo de apuntado del invitado viaja por la red', () => {
    assert.equal(normalizarEntrada({ angulo: 450 }).angulo, 90);
    assert.equal(normalizarEntrada({ angulo: -90 }).angulo, 270);
    assert.equal('angulo' in normalizarEntrada({ disparar: true }), false);

    const punto = puntoEnAngulo(0, 0, 90, 10);
    assert.ok(Math.abs(punto.x - 10) < 1e-9);
    assert.ok(Math.abs(punto.y) < 1e-9);
});
