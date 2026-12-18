import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CanalP2P, ERRORES_CANAL } from '../src/infraestructura/red/canalP2P.js';

class Emisor {
    constructor() {
        this.oyentes = new Map();
    }

    on(evento, oyente) {
        const lista = this.oyentes.get(evento) ?? [];
        lista.push({ oyente, unaVez: false });
        this.oyentes.set(evento, lista);
        return this;
    }

    once(evento, oyente) {
        const lista = this.oyentes.get(evento) ?? [];
        lista.push({ oyente, unaVez: true });
        this.oyentes.set(evento, lista);
        return this;
    }

    off(evento, oyente) {
        const lista = this.oyentes.get(evento) ?? [];
        this.oyentes.set(evento, lista.filter((item) => item.oyente !== oyente));
        return this;
    }

    emit(evento, ...datos) {
        const lista = [...(this.oyentes.get(evento) ?? [])];
        this.oyentes.set(evento, lista.filter((item) => !item.unaVez));
        for (const { oyente } of lista) {
            oyente(...datos);
        }
    }
}

class ConexionFalsa extends Emisor {
    constructor(peer = null) {
        super();
        this.open = false;
        this.enviados = [];
        this.peer = peer;
    }

    abrir() {
        this.open = true;
        this.emit('open');
    }

    send(texto) {
        this.enviados.push(JSON.parse(texto));
    }

    close() {
        if (!this.open) {
            return;
        }
        this.open = false;
        this.emit('close');
    }
}

class PeerFalso extends Emisor {
    constructor(red) {
        super();
        this.red = red;
        this.destroyed = false;
        this.disconnected = false;
        this.conexiones = [];
        setTimeout(() => this.emit('open'), 0);
    }

    connect() {
        const conexion = new ConexionFalsa();
        this.conexiones.push(conexion);
        setTimeout(() => {
            if (this.red.anfitrionDisponible) {
                conexion.abrir();
            } else {
                this.emit('error', { type: 'peer-unavailable' });
            }
        }, 0);
        return conexion;
    }

    reconnect() {
        this.disconnected = false;
    }

    destroy() {
        this.destroyed = true;
    }
}

const esperar = (ms = 5) => new Promise((resolver) => setTimeout(resolver, ms));

function crearCanal({ anfitrionDisponible = true } = {}) {
    const red = { anfitrionDisponible, peers: [] };
    const eventos = [];
    let ahora = 1000;
    const canal = new CanalP2P({
        alConectar: () => eventos.push('conectar'),
        alReconectando: () => eventos.push('reconectando'),
        alDesconectar: () => eventos.push('desconectar'),
        alRecibir: (mensaje) => eventos.push(`dato:${mensaje.tipo}`)
    }, {
        crearPeer: () => {
            const peer = new PeerFalso(red);
            red.peers.push(peer);
            return peer;
        },
        obtenerIce: async () => [],
        reloj: () => ahora,
        tiempos: {
            esperaConexion: 50,
            esperaReintento: 50,
            pausaReintento: 1,
            latido: 100000,
            silencioMaximo: 8000,
            limiteReconexion: 30000
        }
    });
    return { canal, red, eventos, avanzar: (ms) => { ahora += ms; } };
}

test('el invitado se reconecta solo cuando se corta la conexión', async () => {
    const { canal, red, eventos } = crearCanal();

    await canal.unirse('ABCDE');
    assert.deepEqual(eventos, ['conectar']);

    red.peers[0].conexiones[0].close();
    assert.equal(canal.reconectando, true);
    await esperar(20);

    assert.deepEqual(eventos, ['conectar', 'reconectando', 'conectar']);
    assert.equal(canal.reconectando, false);
    assert.equal(canal.conectado, true);
    canal.cerrar();
});

test('el invitado sigue probando mientras el anfitrión no aparece', async () => {
    const { canal, red, eventos } = crearCanal();

    try {
        await canal.unirse('ABCDE');
        red.anfitrionDisponible = false;
        red.peers[0].conexiones[0].close();
        await esperar(80);
        assert.ok(red.peers[0].conexiones.length >= 3, `intentos: ${red.peers[0].conexiones.length}`);
        assert.deepEqual(eventos, ['conectar', 'reconectando']);

        red.anfitrionDisponible = true;
        await esperar(80);
        assert.deepEqual(eventos, ['conectar', 'reconectando', 'conectar']);
    } finally {
        canal.cerrar();
    }
});

test('el anfitrión acepta al invitado de nuevo con el mismo código', async () => {
    const { canal, red, eventos } = crearCanal();

    try {
        await canal.abrirSala('ABCDE');
        const primera = new ConexionFalsa();
        red.peers[0].emit('connection', primera);
        primera.abrir();

        const intrusa = new ConexionFalsa();
        red.peers[0].emit('connection', intrusa);
        intrusa.abrir();
        assert.equal(intrusa.enviados[0].tipo, 'sala-llena');
        await esperar(450);
        assert.equal(intrusa.open, false);

        primera.close();
        const segunda = new ConexionFalsa();
        red.peers[0].emit('connection', segunda);
        segunda.abrir();

        assert.deepEqual(eventos, ['conectar', 'reconectando', 'conectar']);
    } finally {
        canal.cerrar();
    }
});

test('el invitado que llega a una sala llena recibe el aviso y se corta', async () => {
    const { canal, red, eventos } = crearCanal();
    let rechazado = false;
    const canalConAviso = new CanalP2P({
        alConectar: () => eventos.push('conectar'),
        alRechazado: () => { rechazado = true; }
    }, {
        crearPeer: () => {
            const peer = new PeerFalso(red);
            red.peers.push(peer);
            return peer;
        },
        obtenerIce: async () => [],
        tiempos: { latido: 100000 }
    });

    try {
        await canalConAviso.unirse('ABCDE');
        const conexion = red.peers.at(-1).conexiones[0];
        conexion.emit('data', JSON.stringify({ tipo: 'sala-llena' }));
        assert.equal(rechazado, true);
        assert.equal(canalConAviso.conectado, false);
    } finally {
        canalConAviso.cerrar();
        canal.cerrar();
    }
});

test('el anfitrión reemplaza la conexión cuando reconecta el mismo invitado', async () => {
    const { canal, red, eventos } = crearCanal();

    try {
        await canal.abrirSala('ABCDE');
        const primera = new ConexionFalsa('invitado-1');
        red.peers[0].emit('connection', primera);
        primera.abrir();

        const reconexion = new ConexionFalsa('invitado-1');
        red.peers[0].emit('connection', reconexion);
        reconexion.abrir();

        assert.equal(primera.open, false);
        assert.equal(reconexion.open, true);
        assert.equal(reconexion.enviados.some((mensaje) => mensaje.tipo === 'sala-llena'), false);
        assert.deepEqual(eventos, ['conectar', 'conectar']);
    } finally {
        canal.cerrar();
    }
});

test('el anfitrión reemplaza una conexión previa que quedó vieja', async () => {
    const { canal, red, eventos, avanzar } = crearCanal();

    try {
        await canal.abrirSala('ABCDE');
        const anterior = new ConexionFalsa('invitado-viejo');
        red.peers[0].emit('connection', anterior);
        anterior.abrir();

        avanzar(9000);
        const nueva = new ConexionFalsa('invitado-nuevo');
        red.peers[0].emit('connection', nueva);
        nueva.abrir();

        assert.equal(anterior.open, false);
        assert.equal(nueva.open, true);
        assert.equal(nueva.enviados.some((mensaje) => mensaje.tipo === 'sala-llena'), false);
        assert.deepEqual(eventos, ['conectar', 'conectar']);
    } finally {
        canal.cerrar();
    }
});

test('la pestaña oculta no dispara la pérdida de conexión al volver', async () => {
    const { canal, red, eventos, avanzar } = crearCanal();
    const documentoAnterior = globalThis.document;

    try {
        await canal.abrirSala('ABCDE');
        const conexion = new ConexionFalsa('invitado-1');
        red.peers[0].emit('connection', conexion);
        conexion.abrir();

        globalThis.document = { visibilityState: 'hidden', hidden: true };
        avanzar(9000);
        canal.revisar();
        assert.equal(canal.reconectando, false);

        globalThis.document = { visibilityState: 'visible', hidden: false };
        canal.revisar();
        assert.equal(canal.reconectando, false);
        assert.equal(conexion.enviados.at(-1).oculto, false);
        assert.deepEqual(eventos, ['conectar']);
    } finally {
        if (documentoAnterior === undefined) {
            delete globalThis.document;
        } else {
            globalThis.document = documentoAnterior;
        }
        canal.cerrar();
    }
});

test('si el otro lado avisa que está oculto no se corta por silencio', async () => {
    const { canal, red, avanzar } = crearCanal();

    try {
        await canal.abrirSala('ABCDE');
        const conexion = new ConexionFalsa('invitado-1');
        red.peers[0].emit('connection', conexion);
        conexion.abrir();

        conexion.emit('data', JSON.stringify({ tipo: 'ping', t: 1000, oculto: true }));
        avanzar(9000);
        canal.revisar();
        assert.equal(canal.reconectando, false);

        conexion.emit('data', JSON.stringify({ tipo: 'ping', t: 2000, oculto: false }));
        avanzar(9000);
        canal.revisar();
        assert.equal(canal.reconectando, true);
    } finally {
        canal.cerrar();
    }
});

test('sin datos por mucho tiempo se reconecta y al final se rinde', async () => {
    const { canal, red, eventos, avanzar } = crearCanal();

    await canal.abrirSala('ABCDE');
    const conexion = new ConexionFalsa();
    red.peers[0].emit('connection', conexion);
    conexion.abrir();

    avanzar(2000);
    canal.revisar();
    assert.equal(conexion.enviados.at(-1).tipo, 'ping');

    conexion.emit('data', JSON.stringify({ tipo: 'estado', estado: {} }));
    avanzar(9000);
    canal.revisar();
    assert.equal(canal.reconectando, true);

    avanzar(31000);
    canal.revisar();
    assert.deepEqual(eventos, ['conectar', 'dato:estado', 'reconectando', 'desconectar']);
});

test('entrar a una sala que no existe falla sin intentar reconectar', async () => {
    const { canal, eventos } = crearCanal({ anfitrionDisponible: false });

    await assert.rejects(canal.unirse('ZZZZZ'), (error) => error.tipo === ERRORES_CANAL.SALA_INEXISTENTE);
    await esperar(10);
    assert.deepEqual(eventos, []);
    canal.cerrar();
});
