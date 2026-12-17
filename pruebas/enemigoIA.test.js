import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tanque } from '../src/dominio/entidades/tanque.js';
import { EnemigoIA } from '../src/dominio/ia/enemigoIA.js';
import { hayLineaDeVista } from '../src/dominio/servicios/lineaVista.js';

function crearEnemigo(opciones = {}) {
    const tanque = new Tanque({
        x: 100,
        y: 100,
        anguloCasco: 0,
        anguloTorreta: 0,
        ...opciones.tanque
    });

    return new EnemigoIA({ tanque, ...opciones.ia });
}

test('puedeDispararA exige alineación, alcance y línea de vista', () => {
    const enemigo = crearEnemigo();

    assert.equal(enemigo.puedeDispararA(100, 50), true);
    assert.equal(enemigo.puedeDispararA(100, -500), false);

    const muro = { x: 100, y: 75, radio: 30 };
    assert.equal(enemigo.puedeDispararA(100, 50, { muros: [muro] }), false);
    assert.equal(
        enemigo.puedeDispararA(100, 50, { muros: [{ ...muro, activo: false }] }),
        true
    );

    const torcido = crearEnemigo({ tanque: { anguloTorreta: 90 } });
    assert.equal(torcido.puedeDispararA(100, 50), false);
});

test('hayLineaDeVistaAJugador refleja los muros del contexto', () => {
    const enemigo = crearEnemigo();
    const jugador = { x: 500, y: 100 };

    assert.equal(enemigo.hayLineaDeVistaAJugador({ jugador }), true);
    assert.equal(
        enemigo.hayLineaDeVistaAJugador({ jugador, muros: [{ x: 300, y: 100, radio: 40 }] }),
        false
    );
    assert.equal(enemigo.hayLineaDeVistaAJugador({}), false);
});

test('buscarPuntoDeFlanqueo rodea el muro que tapa al jugador', () => {
    const enemigo = crearEnemigo();
    const muro = { x: 300, y: 100, radio: 30 };
    const jugador = { x: 500, y: 100 };

    const flanco = enemigo.buscarPuntoDeFlanqueo(jugador, [muro]);

    assert.notDeepEqual(flanco, jugador);
    assert.equal(hayLineaDeVista(flanco.x, flanco.y, jugador.x, jugador.y, [muro]), true);
});

test('buscarPuntoDeFlanqueo devuelve al jugador si ya hay línea de vista', () => {
    const enemigo = crearEnemigo();
    const jugador = { x: 500, y: 100 };

    assert.deepEqual(enemigo.buscarPuntoDeFlanqueo(jugador, []), jugador);
});

test('puntoDeEvasion elige un lado libre de muros', () => {
    const enemigo = crearEnemigo();
    const jugador = { x: 500, y: 100 };

    const evasion = enemigo.puntoDeEvasion(jugador, []);
    assert.ok(evasion);
    assert.ok(Math.hypot(evasion.x - 100, evasion.y - 100) > 100);

    const tapado = enemigo.puntoDeEvasion(jugador, [{ x: 100, y: 240, radio: 120 }]);
    assert.ok(tapado);
    assert.ok(tapado.y < 100);
});

test('la persecución se activa por detección y dispara solo con línea de vista', () => {
    const enemigo = crearEnemigo();
    const jugador = { x: 100, y: 50 };

    enemigo.actualizar(0.016, { jugador });
    assert.equal(enemigo.estadoActual, 'persecucion');

    const entrada = enemigo.actualizar(0.016, {
        jugador,
        muros: [{ x: 100, y: 75, radio: 30 }]
    });
    assert.equal(entrada.disparar, false);
});

test('al recibir fuego la IA se desplaza lateralmente', () => {
    const enemigo = crearEnemigo();
    const jugador = { x: 500, y: 100 };

    enemigo.actualizar(0.016, { jugador });
    enemigo.tanque.recibirDanio(10);
    assert.equal(enemigo.tanque.impactoReciente, true);

    enemigo.actualizar(0.016, { jugador });

    const objetivo = enemigo.objetivoMovimiento;
    assert.notEqual(objetivo.y, jugador.y);
});
