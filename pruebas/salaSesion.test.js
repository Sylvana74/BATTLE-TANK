import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SalaSesion, ESTADOS_SALA } from '../src/infraestructura/red/salaSesion.js';
import { obtenerSesion } from '../src/infraestructura/red/sesionRed.js';
import { codificarDescripcion } from '../src/infraestructura/red/senalizacion.js';
import { TIPOS_MENSAJE, VERSION_PROTOCOLO } from '../src/infraestructura/red/protocoloRed.js';

const OFERTA = codificarDescripcion({ type: 'offer', sdp: 'v=0\r\noferta' });
const RESPUESTA = codificarDescripcion({ type: 'answer', sdp: 'v=0\r\nrespuesta' });

/** Canal falso con la misma interfaz pública que CanalP2P. */
class CanalFalso {
    constructor(acciones) {
        this.acciones = acciones;
        this.enviados = [];
        this.cerrado = false;
        this.oferta = 'OFERTA-GENERADA';
        this.respuesta = 'RESPUESTA-GENERADA';
        this.ofertaRecibida = null;
        this.respuestaRecibida = null;
    }

    async crearOferta() {
        return this.oferta;
    }

    async aceptarOferta(codigo) {
        this.ofertaRecibida = codigo;
        return this.respuesta;
    }

    async aceptarRespuesta(codigo) {
        this.respuestaRecibida = codigo;
    }

    enviar(mensaje) {
        this.enviados.push(mensaje);
        return true;
    }

    cerrar() {
        this.cerrado = true;
    }
}

function crearSalaDePrueba({ fabricaCodigo = null } = {}) {
    const canales = [];
    const canalesCodigo = [];
    const partidas = [];
    const vistas = [];
    const sala = new SalaSesion({
        crearCanal: (acciones) => {
            const canal = new CanalFalso(acciones);
            canales.push(canal);
            return canal;
        },
        crearCanalCodigo: fabricaCodigo
            ? (acciones) => {
                const canal = fabricaCodigo(acciones);
                canalesCodigo.push(canal);
                return canal;
            }
            : null
    });

    sala.registrarVista((vista) => vistas.push(vista));
    sala.registrarPartida((nivelId) => partidas.push(nivelId));

    return { sala, canales, canalesCodigo, partidas, vistas };
}

test('crearSala genera la oferta y deja el canal en la sesión', async () => {
    const { sala, canales, vistas } = crearSalaDePrueba();

    assert.equal(await sala.crearSala(), true);
    assert.equal(sala.estado, ESTADOS_SALA.OFERTA_LISTA);
    assert.equal(sala.rol, 'host');
    assert.equal(sala.vista.oferta, 'OFERTA-GENERADA');
    assert.equal(obtenerSesion().canal, canales[0]);
    assert.equal(obtenerSesion().rol, 'host');
    assert.equal(vistas.at(-1).estado, ESTADOS_SALA.OFERTA_LISTA);
});

test('conectar completa el handshake en el anfitrión y habilita iniciar', async () => {
    const { sala, canales } = crearSalaDePrueba();

    await sala.crearSala();
    assert.equal(await sala.conectar(RESPUESTA), true);
    assert.equal(canales[0].respuestaRecibida, RESPUESTA);
    assert.equal(sala.estado, ESTADOS_SALA.ESPERANDO_CONEXION);

    assert.equal(sala.iniciarPartida('bosque-claro'), false);

    canales[0].acciones.alConectar();
    assert.equal(sala.estado, ESTADOS_SALA.CONECTADA);

    assert.equal(sala.iniciarPartida('bosque-claro'), true);
    assert.deepEqual(
        canales[0].enviados.at(-1),
        { tipo: TIPOS_MENSAJE.HOLA, version: VERSION_PROTOCOLO, nivel: 'bosque-claro' }
    );
    assert.equal(sala.vista.nivelId, 'bosque-claro');
    assert.equal(obtenerSesion().nivelId, 'bosque-claro');
});

test('unirse acepta una oferta y arranca la partida al recibir hola', async () => {
    const { sala, canales, partidas } = crearSalaDePrueba();

    assert.equal(await sala.unirse(OFERTA), true);
    assert.equal(sala.estado, ESTADOS_SALA.ESPERANDO_CONEXION);
    assert.equal(sala.rol, 'invitado');
    assert.equal(sala.vista.respuesta, 'RESPUESTA-GENERADA');
    assert.equal(canales[0].ofertaRecibida, OFERTA);

    canales[0].acciones.alConectar();
    assert.equal(sala.estado, ESTADOS_SALA.CONECTADA);

    canales[0].acciones.alRecibir({
        tipo: TIPOS_MENSAJE.HOLA,
        version: 1,
        nivel: 'desierto-dunas'
    });

    assert.deepEqual(partidas, ['desierto-dunas']);
    assert.equal(sala.vista.nivelId, 'desierto-dunas');
});

test('unirse rechaza códigos que no son ofertas', async () => {
    const { sala } = crearSalaDePrueba();

    assert.equal(await sala.unirse('basura'), false);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.match(sala.vista.mensaje, /oferta válida/);
});

test('un hola con versión incompatible no arranca la partida', async () => {
    const { sala, canales, partidas } = crearSalaDePrueba();

    await sala.unirse(OFERTA);
    canales[0].acciones.alConectar();
    canales[0].acciones.alRecibir({
        tipo: TIPOS_MENSAJE.HOLA,
        version: VERSION_PROTOCOLO + 1,
        nivel: 'bosque-claro'
    });

    assert.deepEqual(partidas, []);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.match(sala.vista.mensaje, /versión/i);
});

test('conectar exige una oferta host previa y una respuesta válida', async () => {
    const { sala } = crearSalaDePrueba();

    assert.equal(await sala.conectar(RESPUESTA), false);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);

    await sala.crearSala();
    assert.equal(await sala.conectar(OFERTA), false);
    assert.match(sala.vista.mensaje, /respuesta válida/);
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

    await sala.unirse(OFERTA);
    canales[0].acciones.alRecibir({ tipo: TIPOS_MENSAJE.PING, t: 42 });

    assert.deepEqual(canales[0].enviados.at(-1), {
        tipo: TIPOS_MENSAJE.PONG,
        version: VERSION_PROTOCOLO,
        t: 42
    });
});

test('la vista se puede registrar y liberar', () => {
    const sala = new SalaSesion({ crearCanal: () => new CanalFalso({}) });
    const recibidas = [];
    const vista = (estado) => recibidas.push(estado);

    sala.registrarVista(vista);
    sala.reconectar();
    assert.equal(recibidas.length, 1);

    // Quitar otra vista no toca la registrada.
    sala.quitarVista(() => {});
    sala.reconectar();
    assert.equal(recibidas.length, 2);

    sala.quitarVista(vista);
    sala.reconectar();
    assert.equal(recibidas.length, 2);
});

/** Canal falso del modo por código (sin oferta/respuesta). */
class CanalCodigoFalso {
    constructor(acciones) {
        this.acciones = acciones;
        this.entradas = [];
        this.enviados = [];
        this.cerrado = false;
        this.falla = false;
    }

    async entrar(codigo, rol) {
        this.entradas.push({ codigo, rol });
        return !this.falla;
    }

    enviar(mensaje) {
        this.enviados.push(mensaje);
        return true;
    }

    cerrar() {
        this.cerrado = true;
    }
}

test('crearSalaConCodigo abre la sala por código y espera al invitado', async () => {
    const { sala, canalesCodigo, vistas } = crearSalaDePrueba({
        fabricaCodigo: (acciones) => new CanalCodigoFalso(acciones)
    });

    assert.equal(await sala.crearSalaConCodigo(), true);
    assert.equal(sala.estado, ESTADOS_SALA.ESPERANDO_INVITADO);
    assert.equal(sala.rol, 'host');
    assert.equal(sala.vista.codigo.length, 6);
    assert.equal(canalesCodigo[0].entradas[0].codigo, sala.vista.codigo);
    assert.equal(canalesCodigo[0].entradas[0].rol, 'host');
    assert.equal(obtenerSesion().canal, canalesCodigo[0]);
    assert.equal(obtenerSesion().rol, 'host');
    assert.equal(vistas.at(-1).estado, ESTADOS_SALA.ESPERANDO_INVITADO);
    assert.match(sala.vista.mensaje, new RegExp(sala.vista.codigo));
});

test('unirseConCodigo normaliza el código y entra como invitado', async () => {
    const { sala, canalesCodigo } = crearSalaDePrueba({
        fabricaCodigo: (acciones) => new CanalCodigoFalso(acciones)
    });

    assert.equal(await sala.unirseConCodigo(' tank-42 '), true);
    assert.equal(sala.estado, ESTADOS_SALA.ESPERANDO_CONEXION);
    assert.equal(sala.rol, 'invitado');
    assert.equal(sala.vista.codigo, 'TANK42');
    assert.deepEqual(canalesCodigo[0].entradas[0], { codigo: 'TANK42', rol: 'invitado' });
    assert.equal(obtenerSesion().rol, 'invitado');
});

test('unirseConCodigo rechaza un código inválido sin abrir canal', async () => {
    const { sala, canalesCodigo } = crearSalaDePrueba({
        fabricaCodigo: (acciones) => new CanalCodigoFalso(acciones)
    });

    assert.equal(await sala.unirseConCodigo('abc'), false);
    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.match(sala.vista.mensaje, /6 letras/);
    assert.equal(canalesCodigo.length, 0);
});

test('el fallo del canal por código deja la sala en error', async () => {
    const { sala, canalesCodigo } = crearSalaDePrueba({
        fabricaCodigo: (acciones) => new CanalCodigoFalso(acciones)
    });

    await sala.crearSalaConCodigo();
    canalesCodigo[0].acciones.alFallar('sala.mensajes.tiempoAgotado');

    assert.equal(sala.estado, ESTADOS_SALA.ERROR);
    assert.match(sala.vista.mensaje, /5 minutos/);
    assert.equal(obtenerSesion().canal, null);
});

test('cuando el invitado entra, la sala por código queda conectada y el host puede iniciar', async () => {
    const { sala, canalesCodigo } = crearSalaDePrueba({
        fabricaCodigo: (acciones) => new CanalCodigoFalso(acciones)
    });

    await sala.crearSalaConCodigo();
    canalesCodigo[0].acciones.alConectar();

    assert.equal(sala.estado, ESTADOS_SALA.CONECTADA);
    assert.equal(sala.iniciarPartida('bosque-claro'), true);
});
