import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_ID, CanalTrystero } from '../src/infraestructura/red/canalTrystero.js';

/** Sala falsa con la parte de la API de Trystero que usa el canal. */
class SalaFalsa {
    constructor() {
        this.manejadores = {};
        this.enviados = [];
        this.salidas = 0;
        this.nombreAccion = null;
    }

    makeAction(nombre) {
        this.nombreAccion = nombre;
        return {
            send: (texto) => this.enviados.push(texto),
            onMessage: (manejador) => {
                this.manejadores.recibir = manejador;
            }
        };
    }

    onPeerJoin(manejador) {
        this.manejadores.peerJoin = manejador;
    }

    onPeerLeave(manejador) {
        this.manejadores.peerLeave = manejador;
    }

    onError(manejador) {
        this.manejadores.error = manejador;
    }

    leave() {
        this.salidas++;
    }
}

function crearCanalDePrueba({ esperaMs = 60000 } = {}) {
    const eventos = [];
    const salas = [];
    const llamadas = [];

    const canal = new CanalTrystero(
        {
            alConectar: () => eventos.push('conectar'),
            alDesconectar: () => eventos.push('desconectar'),
            alRecibir: (mensaje) => eventos.push({ recibir: mensaje }),
            alFallar: (clave) => eventos.push({ fallar: clave })
        },
        {
            esperaMs,
            joinRoom: (configuracion, codigo) => {
                llamadas.push({ configuracion, codigo });
                const sala = new SalaFalsa();
                salas.push(sala);
                return sala;
            }
        }
    );

    return { canal, eventos, salas, llamadas };
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

test('entrar se une a la sala con el código y configura la app', async () => {
    const { canal, llamadas } = crearCanalDePrueba();

    assert.equal(await canal.entrar('TANK42', 'host'), true);
    assert.equal(canal.rol, 'host');
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].codigo, 'TANK42');
    assert.equal(llamadas[0].configuracion.appId, APP_ID);
    assert.equal(llamadas[0].configuracion.maxUsers, 2);
    assert.equal(llamadas[0].configuracion.identity, 'none');
    assert.match(llamadas[0].configuracion.password, /TANK42/);

    canal.cerrar();
});

test('entrar rechaza códigos vacíos', async () => {
    const { canal, llamadas } = crearCanalDePrueba();

    assert.equal(await canal.entrar('', 'host'), false);
    assert.equal(llamadas.length, 0);
});

test('el primer peer conecta y su salida desconecta (sin duplicados)', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba();

    await canal.entrar('TANK42', 'host');
    salas[0].manejadores.peerJoin();
    salas[0].manejadores.peerJoin();

    assert.equal(canal.conectado, true);
    assert.deepEqual(eventos, ['conectar']);

    salas[0].manejadores.peerLeave();
    assert.equal(canal.conectado, false);
    assert.deepEqual(eventos, ['conectar', 'desconectar']);

    canal.cerrar();
});

test('enviar exige conexión y manda el mensaje serializado', async () => {
    const { canal, salas } = crearCanalDePrueba();

    await canal.entrar('TANK42', 'invitado');
    assert.equal(canal.enviar({ tipo: 'ping' }), false);

    salas[0].manejadores.peerJoin();
    assert.equal(canal.enviar({ tipo: 'ping', t: 1 }), true);
    assert.equal(salas[0].enviados.at(-1), '{"tipo":"ping","t":1}');

    canal.cerrar();
});

test('los mensajes recibidos se validan y se reenvían a las acciones', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba();

    await canal.entrar('TANK42', 'host');
    salas[0].manejadores.recibir('{"tipo":"pong","t":5}');
    salas[0].manejadores.recibir({ tipo: 'hola', nivel: 'bosque-claro' });
    salas[0].manejadores.recibir('basura');
    salas[0].manejadores.recibir('{"sinTipo":true}');

    assert.deepEqual(eventos, [
        { recibir: { tipo: 'pong', t: 5 } },
        { recibir: { tipo: 'hola', nivel: 'bosque-claro' } }
    ]);

    canal.cerrar();
});

test('sin confirmación en el plazo avisa y sale de la sala', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba({ esperaMs: 5 });

    await canal.entrar('TANK42', 'host');
    await esperar(25);

    assert.deepEqual(eventos, [{ fallar: 'sala.mensajes.tiempoAgotado' }]);
    assert.equal(salas[0].salidas, 1);
    assert.equal(canal.conectado, false);
});

test('la conexión antes del plazo cancela la espera', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba({ esperaMs: 10 });

    await canal.entrar('TANK42', 'host');
    salas[0].manejadores.peerJoin();
    await esperar(25);

    assert.deepEqual(eventos, ['conectar']);
    canal.cerrar();
});

test('un error de sala llena avisa y cierra la sala', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba();

    await canal.entrar('TANK42', 'host');
    salas[0].manejadores.error({ code: 'room-full' });

    assert.deepEqual(eventos, [{ fallar: 'sala.mensajes.salaLlena' }]);
    assert.equal(salas[0].salidas, 1);
});

test('cerrar sale de la sala, cancela la espera y no avisa desconexión', async () => {
    const { canal, eventos, salas } = crearCanalDePrueba({ esperaMs: 5 });

    await canal.entrar('TANK42', 'host');
    canal.cerrar();
    await esperar(20);

    assert.deepEqual(eventos, []);
    assert.equal(salas[0].salidas, 1);
});
