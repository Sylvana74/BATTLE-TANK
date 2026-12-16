import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    Arma,
    INTERVALO_RECARGA_PASIVA,
    INTERVALO_RECARGA_PASIVA_BAJA,
    UMBRAL_RECARGA_PASIVA_BAJA,
    INTERVALO_RECARGA_PASIVA_EMERGENCIA,
    UMBRAL_RECARGA_EMERGENCIA,
    DURACION_RECARGA_MANUAL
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

test('la recarga pasiva se acelera con poca munición y con cargador vacío usa emergencia', () => {
    assert.ok(INTERVALO_RECARGA_PASIVA_BAJA < INTERVALO_RECARGA_PASIVA);
    assert.ok(INTERVALO_RECARGA_PASIVA_EMERGENCIA < INTERVALO_RECARGA_PASIVA_BAJA);
    assert.equal(UMBRAL_RECARGA_EMERGENCIA, 8);

    const poca = new Arma({ municionMaxima: 40 });
    poca.ajustarMunicion(10);
    poca.actualizar(INTERVALO_RECARGA_PASIVA_BAJA - 0.001);
    assert.equal(poca.municionActual, 10);
    poca.actualizar(0.001);
    assert.equal(poca.municionActual, 11);

    const vacia = new Arma({ municionMaxima: 40 });
    vacia.ajustarMunicion(0);
    assert.equal(vacia.enRecargaEmergencia, true);
    vacia.actualizar(INTERVALO_RECARGA_PASIVA_EMERGENCIA - 0.001);
    assert.equal(vacia.municionActual, 0);
    vacia.actualizar(0.001);
    assert.equal(vacia.municionActual, 1);
    assert.equal(vacia.enRecargaEmergencia, true);

    const media = new Arma({ municionMaxima: 40 });
    media.ajustarMunicion(11);
    media.actualizar(INTERVALO_RECARGA_PASIVA_BAJA);
    assert.equal(media.municionActual, 11);
});

test('la recarga de emergencia repone hasta el umbral y luego vuelve al ritmo normal', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(0);

    arma.actualizar(INTERVALO_RECARGA_PASIVA_EMERGENCIA * 7);
    assert.equal(arma.municionActual, 7);
    assert.equal(arma.enRecargaEmergencia, true);

    arma.actualizar(INTERVALO_RECARGA_PASIVA_EMERGENCIA);
    assert.equal(arma.municionActual, 8);
    assert.equal(arma.enRecargaEmergencia, false);

    arma.actualizar(INTERVALO_RECARGA_PASIVA_BAJA - 0.001);
    assert.equal(arma.municionActual, 8);
    arma.actualizar(0.001);
    assert.equal(arma.municionActual, 9);
});

test('la recarga de emergencia se activa al consumir el último disparo', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(1);
    assert.equal(arma.enRecargaEmergencia, false);
    assert.equal(arma.consumirDisparo(), true);
    assert.equal(arma.municionActual, 0);
    assert.equal(arma.enRecargaEmergencia, true);
});

test('la recarga manual llena el cargador en su duración y bloquea disparos', () => {
    assert.equal(DURACION_RECARGA_MANUAL, 1.8);

    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(10);
    assert.equal(arma.recargando, false);
    assert.equal(arma.iniciarRecargaManual(), true);
    assert.equal(arma.recargando, true);
    assert.equal(arma.iniciarRecargaManual(), false, 'idempotente');

    assert.equal(arma.puedeDisparar, false);
    assert.equal(arma.consumirDisparo(), false);

    arma.actualizar(DURACION_RECARGA_MANUAL - 0.001);
    assert.equal(arma.recargando, true);
    assert.equal(arma.municionActual, 10);
    arma.actualizar(0.001);
    assert.equal(arma.recargando, false);
    assert.equal(arma.municionActual, 40);
    assert.equal(arma.puedeDisparar, true);
});

test('la recarga manual pausa la recarga pasiva y se cancela al sincronizar munición', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(10);
    arma.iniciarRecargaManual();
    arma.actualizar(INTERVALO_RECARGA_PASIVA + 0.1);
    assert.equal(arma.municionActual, 10, 'la pasiva no avanza durante la manual');
    assert.equal(arma.recargando, true);

    arma.ajustarMunicion(25);
    assert.equal(arma.recargando, false, 'ajustarMunicion cancela la recarga manual');
    assert.equal(arma.municionActual, 25);
});

test('ajustarRecargaManual sincroniza el temporizador desde la red', () => {
    const arma = new Arma({ municionMaxima: 40 });
    arma.ajustarMunicion(10);
    arma.ajustarRecargaManual(1.2);
    assert.equal(arma.recargando, true);
    assert.ok(Math.abs(arma.segundosRecargaManual - 1.2) < 1e-9);

    arma.ajustarRecargaManual(Number.NaN);
    assert.ok(Math.abs(arma.segundosRecargaManual - 1.2) < 1e-9, 'valores inválidos se ignoran');

    arma.ajustarRecargaManual(0);
    assert.equal(arma.recargando, false);

    arma.ajustarRecargaManual(99);
    assert.ok(arma.segundosRecargaManual <= DURACION_RECARGA_MANUAL, 'nunca supera la duración');
});

test('la recarga manual no inicia con el cargador lleno', () => {
    const vacio = new Arma({ municionMaxima: 40 });
    assert.equal(vacio.iniciarRecargaManual(), false, 'cargador lleno al inicio');

    const lleno = new Arma({ municionMaxima: 40 });
    lleno.ajustarMunicion(40);
    assert.equal(lleno.iniciarRecargaManual(), false);

    const casi = new Arma({ municionMaxima: 40 });
    casi.ajustarMunicion(39);
    assert.equal(casi.iniciarRecargaManual(), true);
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
        umbralRecargaBaja: 0,
        intervaloRecargaEmergencia: 0.5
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
