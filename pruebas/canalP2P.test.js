import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CanalP2P } from '../src/infraestructura/red/canalP2P.js';
import {
    registrarAcciones,
    limpiarAcciones,
    cerrarSesion
} from '../src/infraestructura/red/sesionRed.js';

class CanalDatosFalso {
    constructor() {
        this.readyState = 'open';
        this.oyentes = new Map();
        this.enviados = [];
    }

    addEventListener(tipo, manejador) {
        if (!this.oyentes.has(tipo)) {
            this.oyentes.set(tipo, []);
        }
        this.oyentes.get(tipo).push(manejador);
    }

    emitir(tipo, evento = {}) {
        for (const manejador of this.oyentes.get(tipo) ?? []) {
            manejador(evento);
        }
    }

    send(texto) {
        this.enviados.push(texto);
    }

    close() {
        this.readyState = 'closed';
        this.emitir('close');
    }
}

class ConexionFalsa {
    constructor() {
        this.iceGatheringState = 'complete';
        this.connectionState = 'new';
        this.localDescription = null;
        this.remoteDescription = null;
        this.oyentes = new Map();
        this.canales = [];
    }

    addEventListener(tipo, manejador) {
        if (!this.oyentes.has(tipo)) {
            this.oyentes.set(tipo, []);
        }
        this.oyentes.get(tipo).push(manejador);
    }

    removeEventListener(tipo, manejador) {
        this.oyentes.set(
            tipo,
            (this.oyentes.get(tipo) ?? []).filter((oyente) => oyente !== manejador)
        );
    }

    emitir(tipo) {
        for (const manejador of [...(this.oyentes.get(tipo) ?? [])]) {
            manejador();
        }
    }

    createDataChannel() {
        const canal = new CanalDatosFalso();
        this.canales.push(canal);
        return canal;
    }

    async createOffer() {
        return { type: 'offer', sdp: 'v=0' };
    }

    async setLocalDescription(descripcion) {
        this.localDescription = descripcion;
    }

    async setRemoteDescription(descripcion) {
        this.remoteDescription = descripcion;
    }

    async createAnswer() {
        return { type: 'answer', sdp: 'v=0' };
    }

    close() {
        this.connectionState = 'closed';
    }
}

async function crearCanal(acciones = {}) {
    const conexion = new ConexionFalsa();
    const canal = new CanalP2P(acciones, { crearConexion: () => conexion });
    const codigo = await canal.crearOferta();

    return { canal, conexion, codigo, datos: conexion.canales[0] };
}

test('la oferta generada es un código decodificable', async () => {
    const { codigo } = await crearCanal();

    assert.equal(typeof codigo, 'string');
    assert.equal(JSON.parse(atob(codigo)).type, 'offer');
});

test('los mensajes van a la partida registrada y vuelven a la sala', async () => {
    cerrarSesion();

    const recibidosSala = [];
    const recibidosJuego = [];
    const { datos } = await crearCanal({
        alRecibir: (mensaje) => recibidosSala.push(mensaje)
    });

    datos.emitir('message', { data: JSON.stringify({ tipo: 'ping' }) });
    assert.equal(recibidosSala.length, 1);

    const accionesJuego = { alRecibir: (mensaje) => recibidosJuego.push(mensaje) };
    registrarAcciones(accionesJuego);

    datos.emitir('message', { data: JSON.stringify({ tipo: 'estado' }) });
    assert.equal(recibidosJuego.length, 1);
    assert.equal(recibidosSala.length, 1);

    limpiarAcciones(accionesJuego);

    datos.emitir('message', { data: JSON.stringify({ tipo: 'pong' }) });
    assert.equal(recibidosSala.length, 2);

    cerrarSesion();
});

test('enviar serializa por el canal de datos abierto', async () => {
    const { canal, datos } = await crearCanal();

    assert.equal(canal.enviar({ tipo: 'ping', t: 1 }), true);
    assert.deepEqual(JSON.parse(datos.enviados[0]), { tipo: 'ping', t: 1 });

    datos.readyState = 'closed';
    assert.equal(canal.enviar({ tipo: 'ping' }), false);
});

test('disconnected espera la ventana de gracia y connected la cancela', async (t) => {
    cerrarSesion();
    t.mock.timers.enable({ apis: ['setTimeout'] });

    const avisos = [];
    const { conexion } = await crearCanal({
        alDesconectar: () => avisos.push('desconectado')
    });

    conexion.connectionState = 'disconnected';
    conexion.emitir('connectionstatechange');
    t.mock.timers.tick(4000);
    assert.deepEqual(avisos, []);

    conexion.connectionState = 'connected';
    conexion.emitir('connectionstatechange');
    t.mock.timers.tick(2000);
    assert.deepEqual(avisos, []);

    conexion.connectionState = 'disconnected';
    conexion.emitir('connectionstatechange');
    t.mock.timers.tick(5000);
    assert.deepEqual(avisos, ['desconectado']);

    cerrarSesion();
});

test('failed avisa de inmediato', async (t) => {
    cerrarSesion();
    t.mock.timers.enable({ apis: ['setTimeout'] });

    const avisos = [];
    const { conexion } = await crearCanal({
        alDesconectar: () => avisos.push('desconectado')
    });

    conexion.connectionState = 'failed';
    conexion.emitir('connectionstatechange');

    assert.deepEqual(avisos, ['desconectado']);

    cerrarSesion();
});
