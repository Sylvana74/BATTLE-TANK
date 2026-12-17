import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    MAPEO_COMPLETO,
    MAPEO_JUGADOR_1,
    MAPEO_JUGADOR_2
} from '../src/infraestructura/adaptadores/entradaTeclado.js';
import { entradaVacia, normalizarEntrada } from '../src/infraestructura/red/protocoloRed.js';

const TECLADO = readFileSync(
    new URL('../src/infraestructura/adaptadores/entradaTeclado.js', import.meta.url),
    'utf8'
);
const TACTIL = readFileSync(
    new URL('../src/infraestructura/adaptadores/entradaTactil.js', import.meta.url),
    'utf8'
);
const CONTROLADOR = readFileSync(
    new URL('../src/presentacion/controladores/controladorPartida.js', import.meta.url),
    'utf8'
);

test('la tecla R recarga en el mapeo completo y del jugador 1', () => {
    assert.equal(MAPEO_COMPLETO.KeyR, 'recargar');
    assert.equal(MAPEO_JUGADOR_1.KeyR, 'recargar');
    assert.equal(MAPEO_JUGADOR_2.KeyR, undefined, 'J2 no usa R para evitar conflictos');
    assert.equal(MAPEO_JUGADOR_2.Enter, 'disparar');
});

test('los adaptadores y el controlador exponen recargar en su estado vacío', () => {
    assert.match(TECLADO, /recargar:\s*false/);
    assert.match(TACTIL, /recargar:\s*false/);
    assert.match(CONTROLADOR, /recargar:\s*false/);
});

test('el contrato de red propaga recargar desde la entrada del invitado', () => {
    assert.equal(entradaVacia().recargar, false);

    const entrada = normalizarEntrada({ recargar: true, disparar: false });
    assert.equal(entrada.recargar, true);

    const sinClave = normalizarEntrada({ adelante: true });
    assert.equal(sinClave.recargar, false, 'los mensajes viejos quedan en false');
});

test('el controlador fusiona el recargar del teclado y lo envía por la red', () => {
    assert.match(CONTROLADOR, /recargar:\s*teclado\.recargar \|\| tactil\.recargar/);
    assert.match(CONTROLADOR, /solicitarRecargaManual\(\)/);
    assert.match(CONTROLADOR, /recargar:\s*entradas\.recargar \|\| this\.#recargarPendiente/);
    assert.match(CONTROLADOR, /arma\.iniciarRecargaManual\(\)/);
});

test('el contrato de red propaga el joystick y el apuntado del invitado', () => {
    const entrada = normalizarEntrada({
        direccion: 90,
        intensidad: 0.5,
        apuntado: 180
    });

    assert.equal(entrada.direccion, 90);
    assert.equal(entrada.intensidad, 0.5);
    assert.equal(entrada.apuntado, 180);
});
