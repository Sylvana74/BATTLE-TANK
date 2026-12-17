import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    usarCamaraCompartida,
    ZOOM_CAMARA_COMPARTIDA
} from '../src/presentacion/vistas/camaraPartida.js';

test('la cámara compartida es solo para co-op local', () => {
    assert.equal(usarCamaraCompartida({ hayJugador2: true, rolRed: null }), true);
    assert.equal(usarCamaraCompartida({ hayJugador2: true, rolRed: 'host' }), false);
    assert.equal(usarCamaraCompartida({ hayJugador2: true, rolRed: 'invitado' }), false);
    assert.equal(usarCamaraCompartida({ hayJugador2: false, rolRed: null }), false);
    assert.equal(usarCamaraCompartida(), false);
    assert.equal(ZOOM_CAMARA_COMPARTIDA, 0.8);
});
