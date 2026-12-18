import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ColaEntradaRemota,
    DT_MAXIMO_ENTRADA,
    MAX_ENTRADAS_REMOTAS
} from '../src/infraestructura/red/colaEntradaRemota.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';

test('la cola drena las entradas en orden con su dt acotado', () => {
    const cola = new ColaEntradaRemota();
    cola.encolar({ secuencia: 1, dt: 0.03, entrada: { adelante: true } }, 1000);
    cola.encolar({
        secuencia: 2,
        dt: 0.5,
        entrada: { adelante: true, direccion: 90, intensidad: 0.5 }
    }, 1030);
    cola.encolar({ secuencia: 3, dt: -1, entrada: { atras: true } }, 1060);

    const entradas = cola.drenar();
    assert.equal(entradas.length, 3);
    assert.deepEqual(entradas.map((item) => item.secuencia), [1, 2, 3]);
    assert.equal(entradas[0].dt, 0.03);
    assert.equal(entradas[1].dt, DT_MAXIMO_ENTRADA);
    assert.equal(entradas[1].entrada.direccion, 90);
    assert.equal(entradas[1].entrada.intensidad, 0.5);
    assert.equal(entradas[2].dt, 0);
    assert.equal(entradas[2].entrada.atras, true);
    assert.equal(cola.drenar().length, 0);
});

test('sin dt explícito la cola usa el tiempo entre llegadas', () => {
    const cola = new ColaEntradaRemota();
    cola.encolar({ secuencia: 1, entrada: { adelante: true } }, 1000);
    cola.encolar({ secuencia: 2, entrada: { adelante: true } }, 1040);

    const entradas = cola.drenar();
    assert.equal(entradas[0].dt, 0);
    assert.ok(Math.abs(entradas[1].dt - 0.04) < 1e-9);
});

test('la cola marca desborde y descarta las entradas más viejas', () => {
    const cola = new ColaEntradaRemota({ maximo: 2 });
    cola.encolar({ secuencia: 1, dt: 0.03, entrada: {} }, 1000);
    cola.encolar({ secuencia: 2, dt: 0.03, entrada: {} }, 1030);
    cola.encolar({ secuencia: 3, dt: 0.03, entrada: {} }, 1060);

    assert.equal(cola.desbordada, true);
    assert.equal(cola.cantidad, 2);
    assert.deepEqual(cola.drenar().map((item) => item.secuencia), [2, 3]);

    cola.vaciar();
    assert.equal(cola.desbordada, false);
    assert.equal(cola.cantidad, 0);
});

test('la cola usa el tope por defecto de entradas remotas', () => {
    const cola = new ColaEntradaRemota();
    for (let indice = 1; indice <= MAX_ENTRADAS_REMOTAS + 1; indice += 1) {
        cola.encolar({ secuencia: indice, dt: 0.03, entrada: {} }, indice * 33);
    }

    assert.equal(cola.cantidad, MAX_ENTRADAS_REMOTAS);
    assert.equal(cola.desbordada, true);
});

test('drenar la cola al reanudar deja el tanque cerca de la predicción local', () => {
    const crearTanque = () => new Tanque({
        x: 500,
        y: 500,
        limites: { ancho: 2000, alto: 1200 }
    });
    const local = crearTanque();
    const host = crearTanque();
    const cola = new ColaEntradaRemota();
    const dtCuadro = 1 / 60;
    const entrada = { adelante: true };
    let secuencia = 0;
    let acumulado = 0;
    let tiempoEnvio = 0;

    for (let cuadro = 0; cuadro < 90; cuadro += 1) {
        local.actualizar(dtCuadro, entrada);
        tiempoEnvio += dtCuadro;
        acumulado += dtCuadro;
        if (tiempoEnvio >= 1 / 30) {
            tiempoEnvio = 0;
            const dtEntrada = Math.min(DT_MAXIMO_ENTRADA, acumulado);
            acumulado = 0;
            secuencia += 1;
            cola.encolar({ secuencia, dt: dtEntrada, entrada }, 1000 + secuencia * 33);
        }
    }

    for (const item of cola.drenar()) {
        host.actualizar(item.dt, item.entrada);
    }

    assert.ok(Math.hypot(host.x - local.x, host.y - local.y) < 5);
});
