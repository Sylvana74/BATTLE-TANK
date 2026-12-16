import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    BALAS_POR_BAJA,
    recompensarBaja
} from '../src/dominio/servicios/recompensas.js';
import { Arma } from '../src/dominio/valor/arma.js';

function tanque(id, municionActual = 10, municionMaxima = 40) {
    const arma = new Arma({ municionMaxima });
    arma.ajustarMunicion(municionActual);
    return { id, arma };
}

test('la recompensa otorga 4 balas al tanque dueño del daño', () => {
    assert.equal(BALAS_POR_BAJA, 4);

    const jugador = tanque('jugador', 10);
    assert.equal(recompensarBaja('jugador', [jugador]), 4);
    assert.equal(jugador.arma.municionActual, 14);
});

test('la recompensa no supera el máximo de munición', () => {
    const casiLleno = tanque('jugador2', 38);
    assert.equal(recompensarBaja('jugador2', [casiLleno]), 2);
    assert.equal(casiLleno.arma.municionActual, 40);
});

test('la recompensa ignora al enemigo dueño de la bala y a los desconocidos', () => {
    const jugador = tanque('jugador', 10);

    assert.equal(recompensarBaja('enemigo', [jugador]), 0);
    assert.equal(jugador.arma.municionActual, 10);

    assert.equal(recompensarBaja('jugador', []), 0);
    assert.equal(recompensarBaja(null, [jugador]), 0);
    assert.equal(recompensarBaja('', [jugador]), 0);
    assert.equal(recompensarBaja('jugador', null), 0);
});

test('la recompensa tolera tanques incompletos en la lista', () => {
    const jugador = tanque('jugador', 10);
    const lista = [null, undefined, { id: 'jugador2' }, jugador];

    assert.equal(recompensarBaja('jugador', lista), 4);
    assert.equal(recompensarBaja('jugador2', lista), 0, 'sin arma no hay recompensa');
    assert.equal(jugador.arma.municionActual, 14);
});

test('la recompensa también funciona con el arma en recarga manual o emergencia', () => {
    const enRecarga = tanque('jugador', 0);
    enRecarga.arma.iniciarRecargaManual();

    assert.equal(recompensarBaja('jugador', [enRecarga]), 4);
    assert.equal(enRecarga.arma.municionActual, 4);
    assert.equal(enRecarga.arma.recargando, true, 'la recarga manual sigue activa');
});
