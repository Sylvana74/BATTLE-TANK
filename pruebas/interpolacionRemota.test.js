import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    InterpolacionRemota,
    acercarAngulo,
    posicionBalaExtrapolada,
    poseDesdeSnapshot
} from '../src/infraestructura/red/interpolacionRemota.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';
import { crearSnapshotPartida } from '../src/infraestructura/red/snapshotPartida.js';

function tanqueEn(x, y) {
    return new Tanque({ id: 'prueba', x, y, vidaMaxima: 100 });
}

test('el snapshot trae ángulos y vida con los nombres cortos y se leen bien', () => {
    assert.deepEqual(poseDesdeSnapshot({ x: 1, y: 2, casco: 90, torreta: 45 }), {
        x: 1, y: 2, anguloCasco: 90, anguloTorreta: 45
    });

    const tanque = tanqueEn(0, 0);
    const interpolacion = new InterpolacionRemota();
    interpolacion.fijar(tanque, { x: 10, y: 20, casco: 90, torreta: 180, vida: 40 });
    assert.equal(tanque.anguloCasco, 90);
    assert.equal(tanque.anguloTorreta, 180);
    assert.equal(tanque.vidaActual, 40);
});

test('el movimiento remoto se suaviza en vez de saltar', () => {
    const tanque = tanqueEn(100, 100);
    const interpolacion = new InterpolacionRemota();
    interpolacion.fijar(tanque, { x: 100, y: 100 });
    interpolacion.fijar(tanque, { x: 130, y: 100 });

    assert.equal(tanque.x, 100);
    interpolacion.avanzar(1 / 60);
    assert.ok(tanque.x > 100 && tanque.x < 130);
    for (let i = 0; i < 60; i++) {
        interpolacion.avanzar(1 / 60);
    }
    assert.ok(Math.abs(tanque.x - 130) < 0.5);
});

test('un salto grande (reaparecer) se aplica de una', () => {
    const tanque = tanqueEn(100, 100);
    const interpolacion = new InterpolacionRemota();
    interpolacion.fijar(tanque, { x: 100, y: 100 });
    interpolacion.fijar(tanque, { x: 900, y: 600 });
    assert.equal(tanque.x, 900);
    assert.equal(tanque.y, 600);
});

test('los ángulos giran por el camino corto', () => {
    assert.ok(acercarAngulo(350, 10, 0.5) === 0);
    assert.ok(acercarAngulo(10, 350, 0.5) === 0);
});

test('las balas siguen avanzando entre dos snapshots, con un tope', () => {
    const bala = { x: 0, y: 0, angulo: 90, v: 600 };
    const enCincuentaMs = posicionBalaExtrapolada(bala, 0.05);
    assert.ok(Math.abs(enCincuentaMs.x - 30) < 1e-9);
    assert.ok(Math.abs(enCincuentaMs.y) < 1e-9);
    assert.ok(Math.abs(posicionBalaExtrapolada(bala, 5).x - 72) < 1e-9);
    assert.deepEqual(posicionBalaExtrapolada({ x: 3, y: 4, angulo: 0 }, 1), { x: 3, y: 4 });
});

test('el snapshot incluye la velocidad de cada bala', () => {
    const snapshot = crearSnapshotPartida({ balas: [{ x: 1, y: 2, angulo: 3, velocidad: 500, duenoId: 'jugador' }] });
    assert.equal(snapshot.balas[0].v, 500);
});
