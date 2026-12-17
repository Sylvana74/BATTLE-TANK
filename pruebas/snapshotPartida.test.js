import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tanque } from '../src/dominio/entidades/tanque.js';
import { Arma } from '../src/dominio/valor/arma.js';
import {
    snapshotJugador,
    snapshotEnemigo
} from '../src/infraestructura/red/snapshotPartida.js';

test('el snapshot del jugador usa los nombres que sincronizar entiende', () => {
    const origen = new Tanque({
        x: 123.456,
        y: 200.4,
        anguloCasco: 45.3,
        anguloTorreta: 90.6,
        vidaMaxima: 100,
        arma: new Arma({ municionMaxima: 10 })
    });
    origen.recibirDanio(25.5);

    const datos = snapshotJugador(origen);

    assert.equal(datos.x, 123.5);
    assert.equal(datos.y, 200.4);
    assert.equal(datos.anguloCasco, 45.3);
    assert.equal(datos.anguloTorreta, 90.6);
    assert.equal(datos.vidaActual, 74.5);
    assert.equal(datos.municion, 10);
    assert.equal(datos.visible, true);

    // El contrato es el ida y vuelta: lo que manda el emisor, el receptor lo
    // aplica en el tanque.
    const destino = new Tanque({ x: 0, y: 0, vidaMaxima: 100 });
    destino.sincronizar(datos);

    assert.equal(destino.x, datos.x);
    assert.equal(destino.y, datos.y);
    assert.ok(Math.abs(destino.anguloCasco - datos.anguloCasco) < 1e-9);
    assert.ok(Math.abs(destino.anguloTorreta - datos.anguloTorreta) < 1e-9);
    assert.equal(destino.vidaActual, datos.vidaActual);
});

test('un tanque destruido viaja como no visible', () => {
    const tanque = new Tanque({ vidaMaxima: 100 });
    tanque.recibirDanio(100);

    assert.equal(snapshotJugador(tanque).visible, false);
});

test('el snapshot del enemigo incluye arquetipo y campos sincronizables', () => {
    const tanque = new Tanque({
        x: 10,
        y: 20,
        anguloCasco: 30,
        anguloTorreta: 60,
        vidaMaxima: 180
    });
    tanque.recibirDanio(40);

    const datos = snapshotEnemigo({ tanque, arquetipo: 'blindado' });

    assert.equal(datos.tipo, 'blindado');
    assert.equal(datos.max, 180);

    const destino = new Tanque({ vidaMaxima: 180 });
    destino.sincronizar(datos);

    assert.equal(destino.x, datos.x);
    assert.equal(destino.anguloTorreta, datos.anguloTorreta);
    assert.equal(destino.vidaActual, datos.vidaActual);
});
