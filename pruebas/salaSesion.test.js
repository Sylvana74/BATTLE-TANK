import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SalaSesion, ESTADOS_SALA } from '../src/infraestructura/red/salaSesion.js';
import { ERRORES_CANAL } from '../src/infraestructura/red/canalP2P.js';
import { obtenerSesion, registrarAcciones } from '../src/infraestructura/red/sesionRed.js';
import { TIPOS_MENSAJE, VERSION_PROTOCOLO } from '../src/infraestructura/red/protocoloRed.js';

class CanalFalso {
    constructor(acciones, { fallarCon = null } = {}) {
        this.acciones = acciones;
        this.enviados = [];
        this.cerrado = false;
        this.codigoAbierto = null;
        this.codigoUnido = null;
        this.fallarCon = fallarCon;
    }

    async abrirSala(codigo) {
        if (this.fallarCon) {
            throw Object.assign(new Error(this.fallarCon), { tipo: this.fallarCon });
        }
        this.codigoAbierto = codigo;
        return codigo;
    }

    async unirse(codigo) {
        if (this.fallarCon) {
            throw Object.assign(new Error(this.fallarCon), { tipo: this.fallarCon });
        }
        this.codigoUnido = codigo;
        this.acciones.alConectar();
    }

    enviar(mensaje) {
        this.enviados.push(mensaje);
        return true;
    }

    cerrar() {
        this.cerrado = true;
    }
}

function crearSalaDePrueba({ fallos = [], codigos = ['ABCDE'] } = {}) {
    const canales = [];
    const partidas = [];
    const vistas = [];
    let indiceCodigo = 0;

    const sala = new SalaSesion({
        crearCanal: (acciones) => {
            const canal = new CanalFalso(acciones, { fallarCon: fallos[canales.length] ?? null });
            canales.push(canal);
            return canal;
        },
        generarCodigo: () => codigos[Math.min(indiceCodigo++, codigos.length - 1)]
    });

    sala.registrarVista((vista) => vistas.push(vista));
    sala.registrarPartida((nivelId) => partidas.push(nivelId));

    return { sala, canales, partidas, vistas };
}

test('crearSala abre la sala con un código corto y queda esperando rival', async () => {
    const { sala, canales, vistas } = crearSalaDePrueba();

    assert.equal(await sala.crearSala(), true);
    assert.equal(sala.estado, ESTADOS_SALA.ESPERANDO_RIVAL);
    assert.equal(sala.rol, 'host');
    assert.equal(sala.vista.codigo, 'ABCDE');
    assert.equal(canales[0].codigoAbierto, 'ABCDE');
    assert.equal(obtenerSesion().canal, canales[0]);
    assert.equal(obtenerSesion().rol, 'host');
    assert.equal(vistas.at(-1).estado, ESTADOS_SALA.ESPERANDO_RIVAL);
});

test('si el código ya está ocupado se prueba con otro', async () => {
    const { sala, canales } = crearSalaDePrueba({
        fallos: [ERRORES_CANAL.CODIGO_OCUPADO],
        codigos: ['AAAAA', 'BBBBB']
    });

    assert.equal(await sala.crearSala(), true);
    assert.equal(canales.length, 2);
    assert.equal(canales[0].cerrado, true);
    assert.equal(sala.vista.codigo, 'BBBBB');
});

test('sin servidor de salas se informa el error', async () => {
    const { sala } = crearSalaDePrueba({ fallos: [ERRORES_CANAL.SIN_SERVIDOR] });

    assert.equal(await sala.crearSala(), false);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.sinServidor');
});

test('el anfitrión solo puede iniciar con el invitado conectado', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.crearSala();
    assert.equal(sala.iniciarPartida('bosque-claro'), false);

    canales[0].acciones.alConectar();
    assert.equal(sala.estado, ESTADOS_SALA.CONECTADA);

    assert.equal(sala.iniciarPartida('bosque-claro', 'diablo'), true);
    assert.deepEqual(
        canales[0].enviados.at(-1),
        { tipo: TIPOS_MENSAJE.HOLA, version: VERSION_PROTOCOLO, nivel: 'bosque-claro', dificultad: 'diablo' }
    );
    assert.equal(obtenerSesion().nivelId, 'bosque-claro');
});

test('unirse normaliza el código, conecta y arranca al recibir hola', async () => {
    const { sala, canales, partidas } = crearSalaDePrueba();

    assert.equal(await sala.unirse(' ab-cde '), true);
    assert.equal(canales[0].codigoUnido, 'ABCDE');
    assert.equal(sala.estado, ESTADOS_SALA.CONECTADA);
    assert.equal(sala.rol, 'invitado');

    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.HOLA, version: 1, nivel: 'desierto-dunas' });

    assert.deepEqual(partidas, ['desierto-dunas']);
    assert.equal(sala.vista.nivelId, 'desierto-dunas');
});

test('unirse rechaza códigos mal escritos sin abrir conexión', async () => {
    const { sala, canales } = crearSalaDePrueba();

    assert.equal(await sala.unirse('basura'), false);
    assert.equal(canales.length, 0);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.codigoInvalido');
});

test('unirse a una sala que no existe avisa con un mensaje claro', async () => {
    const { sala } = crearSalaDePrueba({ fallos: [ERRORES_CANAL.SALA_INEXISTENTE] });

    assert.equal(await sala.unirse('ZZZZZ'), false);
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.salaInexistente');
});

test('una desconexión pasa a desconectada y reconectar vuelve a inactiva', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.crearSala();
    canales[0].acciones.alConectar();
    canales[0].acciones.alDesconectar();

    assert.equal(sala.estado, ESTADOS_SALA.DESCONECTADA);
    assert.match(sala.vista.mensaje, /Reconectar/);

    sala.reconectar();
    assert.equal(sala.estado, ESTADOS_SALA.INACTIVA);
    assert.equal(sala.rol, null);
    assert.equal(obtenerSesion().canal, null);
});

test('el ping se envía solo con conexión y el pong actualiza la latencia', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.crearSala();
    sala.tick(2);
    assert.equal(canales[0].enviados.length, 0);

    canales[0].acciones.alConectar();
    sala.tick(0.5);
    assert.equal(canales[0].enviados.length, 0);

    sala.tick(0.6);
    assert.equal(canales[0].enviados.at(-1).tipo, TIPOS_MENSAJE.PING);

    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.PONG, t: Date.now() - 50 });
    assert.ok(sala.latencia >= 40 && sala.latencia < 1000);
});

test('el ping recibido se responde con pong', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.unirse('ABCDE');
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.PING, t: 42 });

    assert.deepEqual(canales[0].enviados.at(-1), {
        tipo: TIPOS_MENSAJE.PONG,
        version: VERSION_PROTOCOLO,
        t: 42
    });
});

test('el invitado recibe la dificultad del anfitrión y no reinicia con un hola repetido', async () => {
    const { sala, canales } = crearSalaDePrueba();
    const partidas = [];
    sala.registrarPartida((nivelId, dificultad) => partidas.push([nivelId, dificultad]));

    await sala.unirse('ABCDE');
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.HOLA, nivel: 'ciudad-centro', dificultad: 'facil' });
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.HOLA, nivel: 'ciudad-centro', dificultad: 'facil' });

    assert.deepEqual(partidas, [['ciudad-centro', 'facil']]);
});

test('los mensajes del juego llegan al controlador de la partida', async () => {
    const { sala, canales } = crearSalaDePrueba();
    const recibidos = [];
    const eventos = [];
    registrarAcciones({
        alRecibir: (mensaje) => recibidos.push(mensaje.tipo),
        alReconectando: () => eventos.push('reconectando'),
        alConectar: () => eventos.push('conectar'),
        alDesconectar: () => eventos.push('desconectar')
    });

    await sala.unirse('ABCDE');
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.ESTADO, estado: {} });
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.ENTRADA, entrada: {} });
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.PING, t: 1 });
    canales[0].acciones.alReconectando();
    assert.equal(sala.estado, ESTADOS_SALA.RECONECTANDO);
    canales[0].acciones.alConectar();
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.reconectado');
    canales[0].acciones.alDesconectar();

    assert.deepEqual(recibidos, [TIPOS_MENSAJE.ESTADO, TIPOS_MENSAJE.ENTRADA]);
    assert.deepEqual(eventos, ['conectar', 'reconectando', 'conectar', 'desconectar']);
    registrarAcciones(null);
});

test('al reconectarse en plena partida el anfitrión vuelve a mandar el hola', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.crearSala();
    canales[0].acciones.alConectar();
    sala.iniciarPartida('desierto-dunas', 'dificil');
    canales[0].enviados.length = 0;

    canales[0].acciones.alReconectando();
    canales[0].acciones.alConectar();

    assert.equal(canales[0].enviados[0].tipo, TIPOS_MENSAJE.HOLA);
    assert.equal(canales[0].enviados[0].nivel, 'desierto-dunas');
    assert.equal(canales[0].enviados[0].dificultad, 'dificil');
});

test('la vista se puede registrar y liberar', () => {
    const sala = new SalaSesion({ crearCanal: (acciones) => new CanalFalso(acciones) });
    const recibidas = [];
    const vista = (estado) => recibidas.push(estado);

    sala.registrarVista(vista);
    sala.reconectar();
    assert.equal(recibidas.length, 1);

    sala.quitarVista(() => {});
    sala.reconectar();
    assert.equal(recibidas.length, 2);

    sala.quitarVista(vista);
    sala.reconectar();
    assert.equal(recibidas.length, 2);
});
