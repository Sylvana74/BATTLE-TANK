import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ESPERA_RECUPERACION_MS,
    clasificarEstadoConexion,
    decisionDesconexion
} from '../src/infraestructura/red/estadoConexion.js';

test('clasifica los estados de RTCPeerConnection', () => {
    assert.equal(clasificarEstadoConexion('connected'), 'conectado');
    assert.equal(clasificarEstadoConexion('new'), 'reintentando');
    assert.equal(clasificarEstadoConexion('connecting'), 'reintentando');
    assert.equal(clasificarEstadoConexion('disconnected'), 'reintentando');
    assert.equal(clasificarEstadoConexion('failed'), 'desconectado');
    assert.equal(clasificarEstadoConexion('closed'), 'desconectado');
    assert.equal(clasificarEstadoConexion(undefined), 'desconectado');
});

test('disconnected espera la ventana de gracia antes de avisar', () => {
    assert.equal(ESPERA_RECUPERACION_MS, 5000);
    assert.equal(decisionDesconexion('disconnected', false), 'esperar');
    assert.equal(decisionDesconexion('disconnected', true), 'avisar');
});

test('failed y closed avisan de inmediato, y connected no hace nada', () => {
    assert.equal(decisionDesconexion('failed', false), 'avisar');
    assert.equal(decisionDesconexion('closed', false), 'avisar');
    assert.equal(decisionDesconexion('connected', false), 'nada');
    assert.equal(decisionDesconexion('connected', true), 'nada');
});
