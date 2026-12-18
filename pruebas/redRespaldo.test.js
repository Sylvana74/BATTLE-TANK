import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    leerPaquetes,
    leerPublicacion,
    paquetePublicacion,
    paqueteConexion
} from '../src/infraestructura/red/clienteMqtt.js';
import { claveDeSala, cifrar, descifrar, temaDeSala } from '../src/infraestructura/red/cifradoSala.js';
import { CanalRespaldo, primeraRespuesta } from '../src/infraestructura/red/canalRespaldo.js';
import { CanalMixto } from '../src/infraestructura/red/canalMixto.js';
import { ERRORES_CANAL, errorCanal } from '../src/infraestructura/red/erroresCanal.js';

const esperar = (ms = 5) => new Promise((resolver) => setTimeout(resolver, ms));

test('los paquetes MQTT se arman y se vuelven a leer', () => {
    const texto = 'x'.repeat(300);
    const publicacion = paquetePublicacion('battle-tank-v1/abc/anfitrion', texto);
    const conexion = paqueteConexion('bt-123');
    const unidos = new Uint8Array([...conexion, ...publicacion]);

    const { paquetes, resto } = leerPaquetes(unidos);
    assert.equal(paquetes.length, 2);
    assert.equal(resto.length, 0);
    assert.deepEqual(leerPublicacion(paquetes[1].tipo, paquetes[1].cuerpo), {
        tema: 'battle-tank-v1/abc/anfitrion',
        texto
    });

    const cortado = leerPaquetes(publicacion.slice(0, 50));
    assert.equal(cortado.paquetes.length, 0);
    assert.equal(cortado.resto.length, 50);
});

test('solo quien tiene el código de sala puede leer la señal', async () => {
    const clave = await claveDeSala('ABCDE');
    const otra = await claveDeSala('ZZZZZ');
    const cifrado = await cifrar(clave, { tipo: 'oferta', sdp: 'v=0' });

    assert.deepEqual(await descifrar(clave, cifrado), { tipo: 'oferta', sdp: 'v=0' });
    assert.equal(await descifrar(otra, cifrado), null);
    assert.equal(await descifrar(clave, 'basura'), null);
    assert.equal(await temaDeSala('ABCDE'), await temaDeSala('ABCDE'));
    assert.ok(!(await temaDeSala('ABCDE')).includes('ABCDE'));
});

test('primeraRespuesta devuelve la primera que trae algo', async () => {
    const lenta = new Promise((resolver) => setTimeout(() => resolver({ tipo: 'respuesta' }), 20));
    assert.deepEqual(await primeraRespuesta([Promise.resolve(null), lenta]), { tipo: 'respuesta' });
    assert.equal(await primeraRespuesta([Promise.resolve(null), Promise.reject(new Error('x'))]), null);
    assert.equal(await primeraRespuesta([]), null);
});

class Emisor {
    constructor() {
        this.oyentes = new Map();
    }

    addEventListener(evento, oyente, opciones = {}) {
        const lista = this.oyentes.get(evento) ?? [];
        lista.push({ oyente, unaVez: Boolean(opciones.once) });
        this.oyentes.set(evento, lista);
    }

    removeEventListener(evento, oyente) {
        const lista = this.oyentes.get(evento) ?? [];
        this.oyentes.set(evento, lista.filter((item) => item.oyente !== oyente));
    }

    emitir(evento, datos = {}) {
        const lista = [...(this.oyentes.get(evento) ?? [])];
        this.oyentes.set(evento, lista.filter((item) => !item.unaVez));
        for (const { oyente } of lista) {
            oyente(datos);
        }
    }
}

function crearRedFalsa() {
    const red = { brokers: new Map(), rtcs: new Map(), contador: 0, caidos: new Set() };

    class CanalDatosFalso extends Emisor {
        constructor() {
            super();
            this.readyState = 'connecting';
            this.par = null;
        }

        abrir() {
            this.readyState = 'open';
            this.emitir('open');
        }

        send(texto) {
            const par = this.par;
            setTimeout(() => par?.readyState === 'open' && par.emitir('message', { data: texto }), 0);
        }

        close() {
            if (this.readyState === 'closed') {
                return;
            }
            this.readyState = 'closed';
            this.emitir('close');
            this.par?.close();
        }
    }

    class RtcFalso extends Emisor {
        constructor() {
            super();
            red.contador += 1;
            this.id = red.contador;
            this.iceGatheringState = 'complete';
            this.connectionState = 'new';
            this.canal = null;
            red.rtcs.set(this.id, this);
        }

        createDataChannel() {
            this.canal = new CanalDatosFalso();
            return this.canal;
        }

        async createOffer() {
            return { type: 'offer', sdp: `oferta-${this.id}` };
        }

        async createAnswer() {
            return { type: 'answer', sdp: `respuesta-${this.id}` };
        }

        async setLocalDescription(descripcion) {
            this.localDescription = descripcion;
        }

        async setRemoteDescription(descripcion) {
            this.remoteDescription = descripcion;
            if (descripcion.type !== 'answer') {
                return;
            }
            const anfitrion = red.rtcs.get(Number(descripcion.sdp.split('-')[1]));
            const lado = new CanalDatosFalso();
            lado.par = this.canal;
            this.canal.par = lado;
            anfitrion.emitir('datachannel', { channel: lado });
            setTimeout(() => {
                lado.abrir();
                this.canal.abrir();
            }, 0);
        }

        close() {
            this.connectionState = 'closed';
        }
    }

    class ClienteFalso {
        constructor(url) {
            this.url = url;
            this.abierto = false;
            this.temas = new Set();
            this.manejador = null;
        }

        async conectar() {
            if (red.caidos.has(this.url)) {
                throw new Error('caido');
            }
            this.abierto = true;
            const lista = red.brokers.get(this.url) ?? new Set();
            lista.add(this);
            red.brokers.set(this.url, lista);
            return this;
        }

        alRecibir(manejador) {
            this.manejador = manejador;
        }

        suscribir(tema) {
            this.temas.add(tema);
            return true;
        }

        publicar(tema, texto) {
            for (const cliente of red.brokers.get(this.url) ?? []) {
                if (cliente.abierto && cliente.temas.has(tema)) {
                    setTimeout(() => cliente.manejador?.(tema, texto), 0);
                }
            }
            return true;
        }

        cerrar() {
            this.abierto = false;
        }
    }

    const opciones = {
        crearCliente: (url) => new ClienteFalso(url),
        crearRtc: () => new RtcFalso(),
        obtenerIce: async () => [],
        servidores: ['wss://a', 'wss://b'],
        tiempos: { latido: 100000, pausaReintento: 5 }
    };

    return { red, opciones };
}

test('la red de respaldo conecta anfitrión e invitado y pasa mensajes', async () => {
    const { opciones } = crearRedFalsa();
    const recibidos = [];
    const anfitrion = new CanalRespaldo({ alRecibir: (m) => recibidos.push(m.tipo) }, opciones);
    const invitado = new CanalRespaldo({}, opciones);

    try {
        await anfitrion.abrirSala('ABCDE');
        await invitado.unirse('ABCDE');
        await esperar(10);
        assert.equal(invitado.conectado, true);
        assert.equal(anfitrion.conectado, true);

        invitado.enviar({ tipo: 'entrada', entrada: {} });
        await esperar(10);
        assert.deepEqual(recibidos, ['entrada']);
    } finally {
        anfitrion.cerrar();
        invitado.cerrar();
    }
});

test('la red de respaldo funciona aunque se caiga uno de los dos servidores', async () => {
    const { red, opciones } = crearRedFalsa();
    red.caidos.add('wss://a');
    const anfitrion = new CanalRespaldo({}, opciones);
    const invitado = new CanalRespaldo({}, opciones);

    try {
        await anfitrion.abrirSala('ABCDE');
        await invitado.unirse('ABCDE');
        assert.equal(invitado.conectado, true);
    } finally {
        anfitrion.cerrar();
        invitado.cerrar();
    }
});

test('la red de respaldo avisa sala llena y sala inexistente', async () => {
    const { opciones } = crearRedFalsa();
    const anfitrion = new CanalRespaldo({}, opciones);
    const primero = new CanalRespaldo({}, opciones);
    const segundo = new CanalRespaldo({}, opciones);
    const perdido = new CanalRespaldo({}, opciones);

    try {
        await anfitrion.abrirSala('ABCDE');
        await primero.unirse('ABCDE');
        await esperar(10);
        await assert.rejects(segundo.unirse('ABCDE'), (error) => error.tipo === ERRORES_CANAL.SALA_LLENA);
        await assert.rejects(perdido.unirse('QQQQQ'), (error) => error.tipo === ERRORES_CANAL.SALA_INEXISTENTE);
    } finally {
        for (const canal of [anfitrion, primero, segundo, perdido]) {
            canal.cerrar();
        }
    }
});

test('la red de respaldo reemplaza la conexión del mismo invitado al reconectar', async () => {
    const { opciones } = crearRedFalsa();
    const opcionesInvitado = { ...opciones, generarId: () => 'invitado-1' };
    const opcionesPrimero = {
        ...opcionesInvitado,
        tiempos: { latido: 100000, pausaReintento: 100000 }
    };
    const anfitrion = new CanalRespaldo({}, opciones);
    const primero = new CanalRespaldo({}, opcionesPrimero);
    const reconexion = new CanalRespaldo({}, opcionesInvitado);

    try {
        await anfitrion.abrirSala('ABCDE');
        await primero.unirse('ABCDE');
        await esperar(10);
        assert.equal(anfitrion.conectado, true);

        await reconexion.unirse('ABCDE');
        await esperar(10);

        assert.equal(anfitrion.conectado, true);
        assert.equal(reconexion.conectado, true);
    } finally {
        for (const canal of [anfitrion, primero, reconexion]) {
            canal.cerrar();
        }
    }
});

class HijoFalso {
    constructor(oyente, { fallarUnirse = null, fallarAbrir = null } = {}) {
        this.oyente = oyente;
        this.fallarUnirse = fallarUnirse;
        this.fallarAbrir = fallarAbrir;
        this.conectado = false;
        this.reconectando = false;
        this.enviados = [];
        this.soltado = 0;
        this.cerrado = false;
    }

    async abrirSala() {
        if (this.fallarAbrir) {
            throw errorCanal(this.fallarAbrir);
        }
    }

    async unirse() {
        if (this.fallarUnirse) {
            throw errorCanal(this.fallarUnirse);
        }
        this.conectar();
    }

    conectar() {
        this.conectado = true;
        this.reconectando = false;
        this.oyente.alConectar();
    }

    perder() {
        this.conectado = false;
        this.reconectando = true;
        this.oyente.alReconectando();
    }

    enviar(mensaje) {
        this.enviados.push(mensaje);
        return true;
    }

    revisar() {}

    soltar() {
        this.soltado += 1;
        this.conectado = false;
        this.reconectando = false;
    }

    cerrar() {
        this.cerrado = true;
    }
}

function crearMixto(opcionesPrincipal = {}, opcionesRespaldo = {}) {
    const eventos = [];
    const hijos = {};
    const mixto = new CanalMixto({
        alConectar: () => eventos.push('conectar'),
        alReconectando: () => eventos.push('reconectando'),
        alDesconectar: () => eventos.push('desconectar'),
        alRecibir: (mensaje) => eventos.push(`dato:${mensaje.tipo}`)
    }, {
        crearPrincipal: (oyente) => {
            hijos.principal = new HijoFalso(oyente, opcionesPrincipal);
            return hijos.principal;
        },
        crearRespaldo: (oyente) => {
            hijos.respaldo = new HijoFalso(oyente, opcionesRespaldo);
            return hijos.respaldo;
        }
    });
    return { mixto, hijos, eventos };
}

test('el canal mixto usa PeerJS cuando anda', async () => {
    const { mixto, hijos, eventos } = crearMixto();
    await mixto.unirse('ABCDE');
    assert.equal(mixto.via, 'principal');
    mixto.enviar({ tipo: 'entrada' });
    assert.equal(hijos.principal.enviados.length, 1);
    assert.equal(hijos.respaldo.enviados.length, 0);
    assert.deepEqual(eventos, ['conectar']);
});

test('si PeerJS no responde, entra por la red de respaldo', async () => {
    const { mixto, eventos } = crearMixto({ fallarUnirse: ERRORES_CANAL.SIN_SERVIDOR });
    await mixto.unirse('ABCDE');
    assert.equal(mixto.via, 'respaldo');
    assert.deepEqual(eventos, ['conectar']);
});

test('si ninguna red encuentra la sala, avisa el error más útil', async () => {
    const { mixto } = crearMixto(
        { fallarUnirse: ERRORES_CANAL.SIN_SERVIDOR },
        { fallarUnirse: ERRORES_CANAL.SALA_INEXISTENTE }
    );
    await assert.rejects(mixto.unirse('ABCDE'), (error) => error.tipo === ERRORES_CANAL.SALA_INEXISTENTE);
});

test('si se corta PeerJS en plena partida, la red de respaldo rescata la conexión', async () => {
    const { mixto, hijos, eventos } = crearMixto();
    await mixto.unirse('ABCDE');

    hijos.principal.perder();
    await esperar(5);

    assert.equal(mixto.via, 'respaldo');
    assert.equal(mixto.conectado, true);
    assert.deepEqual(eventos, ['conectar', 'reconectando', 'conectar']);
    hijos.respaldo.oyente.alRecibir({ tipo: 'estado' });
    hijos.principal.oyente.alRecibir({ tipo: 'estado' });
    assert.deepEqual(eventos.at(-1), 'dato:estado');
    assert.equal(eventos.filter((evento) => evento === 'dato:estado').length, 1);
});

test('el anfitrión abre la sala aunque PeerJS esté caído, y cambia de código si está ocupado', async () => {
    const caido = crearMixto({ fallarAbrir: ERRORES_CANAL.SIN_SERVIDOR });
    assert.equal(await caido.mixto.abrirSala('ABCDE'), 'ABCDE');

    const ocupado = crearMixto({ fallarAbrir: ERRORES_CANAL.CODIGO_OCUPADO });
    await assert.rejects(ocupado.mixto.abrirSala('ABCDE'), (error) => error.tipo === ERRORES_CANAL.CODIGO_OCUPADO);
    assert.equal(ocupado.hijos.respaldo.cerrado, true);
});
