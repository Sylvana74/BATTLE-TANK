import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReglasDuelo } from '../src/dominio/modos/reglasDuelo.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';

function crearContexto() {
    const jugador = new Tanque({ x: 100, y: 100, id: 'jugador' });
    const enemigo = new Tanque({ x: 500, y: 500, id: 'enemigo', vidaMaxima: 75 });
    return {
        jugador,
        enemigo,
        jugadores: [jugador],
        enemigos: [enemigo],
        spawnEnemigo: { x: 500, y: 500, angulo: 180 },
        sumarPuntos: () => {},
        crearPowerUp: () => null,
        revivirJugador: () => {},
        revivirEnemigo: () => {}
    };
}

test('el duelo arranca con vidas y kills alineados', () => {
    const reglas = new ReglasDuelo();
    const hud = reglas.obtenerEstadoHud();

    assert.equal(hud.killsParaGanar, 5);
    assert.equal(hud.vidasJugador, 5);
    assert.equal(hud.vidasEnemigo, 5);
    assert.equal(hud.nivelJugador, 1);
    assert.equal(hud.nivelEnemigo, 1);
});

test('iniciar devuelve el spawn del enemigo', () => {
    const reglas = new ReglasDuelo();
    const contexto = crearContexto();

    assert.deepEqual(reglas.iniciar(contexto), [{ x: 500, y: 500, angulo: 180 }]);
});

test('el quinto kill del enemigo da la victoria (no antes)', () => {
    const reglas = new ReglasDuelo();
    const contexto = crearContexto();

    reglas.iniciar(contexto);

    for (let kill = 1; kill <= 4; kill += 1) {
        assert.deepEqual(reglas.alEliminarEnemigo(contexto), { tipo: 'respawn' });
    }

    assert.deepEqual(reglas.alEliminarEnemigo(contexto), { tipo: 'victoria' });
    assert.equal(reglas.estado, 'victoria');
    assert.equal(reglas.obtenerEstadoHud().vidasEnemigo, 0);
});

test('el quinto kill de la IA da la derrota', () => {
    const reglas = new ReglasDuelo();
    const contexto = crearContexto();

    reglas.iniciar(contexto);

    for (let kill = 1; kill <= 4; kill += 1) {
        assert.deepEqual(reglas.alEliminarJugador(contexto), { tipo: 'respawn' });
    }

    assert.deepEqual(reglas.alEliminarJugador(contexto), { tipo: 'derrota' });
    assert.equal(reglas.estado, 'derrota');
});

test('los kills suben de nivel: 2 kills = nivel 2, 4 kills = nivel 3', () => {
    const reglas = new ReglasDuelo();
    const contexto = crearContexto();
    const velocidadInicial = contexto.jugador.velocidadMaxima;
    const danioInicial = contexto.jugador.arma.danio;

    reglas.alEliminarEnemigo(contexto);
    assert.equal(reglas.obtenerEstadoHud().nivelJugador, 1);

    reglas.alEliminarEnemigo(contexto);
    assert.equal(reglas.obtenerEstadoHud().nivelJugador, 2);
    assert.ok(contexto.jugador.velocidadMaxima > velocidadInicial);
    assert.ok(contexto.jugador.arma.danio > danioInicial);

    reglas.alEliminarEnemigo(contexto);
    reglas.alEliminarEnemigo(contexto);
    assert.equal(reglas.obtenerEstadoHud().nivelJugador, 3);
});

test('el respawn se cumple al pasar la demora', () => {
    let revividos = 0;
    const reglas = new ReglasDuelo({ demoraRespawn: 1 });
    const contexto = { ...crearContexto(), revivirEnemigo: () => { revividos += 1; } };

    reglas.alEliminarEnemigo(contexto);
    reglas.actualizar(0.5, contexto);
    assert.equal(revividos, 0);

    reglas.actualizar(0.6, contexto);
    assert.equal(revividos, 1);
});

test('reponerVida suma una vida y respeta el máximo', () => {
    const reglas = new ReglasDuelo();
    const contexto = crearContexto();

    assert.equal(reglas.reponerVida(), false, 'con el máximo no suma');

    reglas.alEliminarJugador(contexto);
    assert.equal(reglas.obtenerEstadoHud().vidasJugador, 4);
    assert.equal(reglas.reponerVida(), true);
    assert.equal(reglas.obtenerEstadoHud().vidasJugador, 5);
});
