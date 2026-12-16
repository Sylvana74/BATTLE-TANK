import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    Arma,
    INTERVALO_RECARGA_PASIVA,
    INTERVALO_RECARGA_PASIVA_BAJA,
    UMBRAL_RECARGA_PASIVA_BAJA
} from '../src/dominio/valor/arma.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';

test('la recarga pasiva normal repone una bala por intervalo', () => {
    assert.equal(INTERVALO_RECARGA_PASIVA, 1.5);
    assert.equal(INTERVALO_RECARGA_PASIVA_BAJA, 1);
    assert.equal(UMBRAL_RECARGA_PASIVA_BAJA, 0.25);

    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(20);

    arma.actualizar(INTERVALO_RECARGA_PASIVA - 0.001);
    assert.equal(arma.municionActual, 20);
    arma.actualizar(0.001);
    assert.equal(arma.municionActual, 21);
});

test('la recarga pasiva se acelera con poca o cero munición', () => {
    assert.ok(INTERVALO_RECARGA_PASIVA_BAJA < INTERVALO_RECARGA_PASIVA);

    const poca = new Arma({ municionMaxima: 40 });
    poca.ajustarMunicion(10);
    poca.actualizar(INTERVALO_RECARGA_PASIVA_BAJA - 0.001);
    assert.equal(poca.municionActual, 10);
    poca.actualizar(0.001);
    assert.equal(poca.municionActual, 11);

    const vacia = new Arma({ municionMaxima: 40 });
    vacia.ajustarMunicion(0);
    vacia.actualizar(INTERVALO_RECARGA_PASIVA_BAJA - 0.001);
    assert.equal(vacia.municionActual, 0);
    vacia.actualizar(0.001);
    assert.equal(vacia.municionActual, 1);

    const media = new Arma({ municionMaxima: 40 });
    media.ajustarMunicion(11);
    media.actualizar(INTERVALO_RECARGA_PASIVA_BAJA);
    assert.equal(media.municionActual, 11);
});

test('la recarga pasiva no supera el máximo ni arrastra progreso al llenarse', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.actualizar(INTERVALO_RECARGA_PASIVA * 10);
    assert.equal(arma.municionActual, 40);

    assert.equal(arma.consumirDisparo(), true);
    assert.equal(arma.municionActual, 39);
    arma.actualizar(INTERVALO_RECARGA_PASIVA - 0.001);
    assert.equal(arma.municionActual, 39);
    arma.actualizar(0.001);
    assert.equal(arma.municionActual, 40);

    const manual = new Arma({ municionMaxima: 40 });
    manual.ajustarMunicion(0);
    manual.actualizar(INTERVALO_RECARGA_PASIVA_BAJA - 0.2);
    manual.recargar(40);
    assert.equal(manual.municionActual, 40);

    assert.equal(manual.consumirDisparo(), true);
    manual.actualizar(INTERVALO_RECARGA_PASIVA - 0.001);
    assert.equal(manual.municionActual, 39);
});

test('la recarga pasiva ignora dt inválido y respeta opciones personalizadas', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(0);
    arma.actualizar(0);
    arma.actualizar(-1);
    arma.actualizar(Number.NaN);
    assert.equal(arma.municionActual, 0);

    const personalizada = new Arma({
        municionMaxima: 40,
        intervaloRecarga: 2,
        intervaloRecargaBaja: 0.5,
        umbralRecargaBaja: 0
    });
    personalizada.ajustarMunicion(1);
    personalizada.actualizar(1.999);
    assert.equal(personalizada.municionActual, 1);
    personalizada.actualizar(0.001);
    assert.equal(personalizada.municionActual, 2);

    personalizada.ajustarMunicion(0);
    personalizada.actualizar(0.499);
    assert.equal(personalizada.municionActual, 0);
    personalizada.actualizar(0.001);
    assert.equal(personalizada.municionActual, 1);
});

test('Tanque avanza la recarga pasiva de su arma en cada actualización', () => {
    const arma = new Arma({ municionMaxima: 40 });
    const tanque = new Tanque({ arma });
    arma.ajustarMunicion(0);

    for (let i = 0; i < 12; i += 1) {
        tanque.actualizar(0.1, {});
    }

    assert.ok(arma.municionActual >= 1);
});
