import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    VERSION_PROTOCOLO,
    TIPOS_MENSAJE,
    LIMITES_SNAPSHOT,
    entradaVacia,
    normalizarEntrada,
    redondear,
    crearMensaje,
    serializarMensaje,
    parsearMensaje,
    esSnapshotValido
} from '../src/infraestructura/red/protocoloRed.js';

test('entradaVacia devuelve todos los controles en false', () => {
    const entrada = entradaVacia();
    assert.deepEqual(Object.keys(entrada).sort(), [
        'adelante',
        'atras',
        'disparar',
        'girarDerecha',
        'girarIzquierda',
        'recargar'
    ]);
    assert.ok(Object.values(entrada).every((valor) => valor === false));
});

test('normalizarEntrada convierte valores truthy a booleanos', () => {
    const entrada = normalizarEntrada({
        adelante: 1,
        atras: 0,
        girarIzquierda: 'si',
        girarDerecha: null,
        disparar: true,
        recargar: 1,
        extra: 'ignorado'
    });

    assert.deepEqual(entrada, {
        adelante: true,
        atras: false,
        girarIzquierda: true,
        girarDerecha: false,
        disparar: true,
        recargar: true
    });
    assert.equal('extra' in entrada, false);
});

test('normalizarEntrada tolera datos inválidos', () => {
    assert.deepEqual(normalizarEntrada(null), entradaVacia());
    assert.deepEqual(normalizarEntrada('hola'), entradaVacia());
    assert.deepEqual(normalizarEntrada(undefined), entradaVacia());
});

test('redondear recorta decimales y sanea valores no finitos', () => {
    assert.equal(redondear(12.3456, 1), 12.3);
    assert.equal(redondear(12.3456, 2), 12.35);
    assert.equal(redondear(1.23456, 9), 1.235);
    assert.equal(redondear(Number.NaN), 0);
    assert.equal(redondear(Infinity), 0);
});

test('crearMensaje incluye tipo y versión de protocolo', () => {
    const mensaje = crearMensaje(TIPOS_MENSAJE.HOLA, { nivel: 'bosque-claro' });

    assert.equal(mensaje.tipo, 'hola');
    assert.equal(mensaje.version, VERSION_PROTOCOLO);
    assert.equal(mensaje.nivel, 'bosque-claro');
});

test('serializar y parsear un mensaje hacen ida y vuelta', () => {
    const original = crearMensaje(TIPOS_MENSAJE.PING, { t: 123456789 });

    assert.deepEqual(parsearMensaje(serializarMensaje(original)), original);
});

test('serializarMensaje devuelve vacío ante ciclos', () => {
    const ciclico = {};
    ciclico.yo = ciclico;

    assert.equal(serializarMensaje(ciclico), '');
});

test('parsearMensaje rechaza entradas inválidas', () => {
    assert.equal(parsearMensaje(''), null);
    assert.equal(parsearMensaje(null), null);
    assert.equal(parsearMensaje('no es json'), null);
    assert.equal(parsearMensaje('{}'), null);
    assert.equal(parsearMensaje('{"tipo": 42}'), null);
    assert.equal(parsearMensaje('{"tipo": "estado"}').tipo, 'estado');
});

test('esSnapshotValido acepta un snapshot completo', () => {
    const snapshot = {
        t: Date.now(),
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: { oleada: 1 }
    };

    assert.equal(esSnapshotValido(snapshot), true);
});

test('esSnapshotValido rechaza snapshots incompletos', () => {
    const valido = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {}
    };

    assert.equal(esSnapshotValido(null), false);
    assert.equal(esSnapshotValido({ ...valido, hud: null }), false);
    assert.equal(esSnapshotValido({ ...valido, balas: 'x' }), false);
    assert.equal(esSnapshotValido({ ...valido, t: 'ahora' }), false);
    assert.equal(esSnapshotValido({ ...valido, enemigos: undefined }), false);
});

test('esSnapshotValido acepta muros activos y avisos de oleada opcionales bien formados', () => {
    const snapshot = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {},
        murosActivos: [0, 2, 5],
        eventoOleada: { secuencia: 1, oleada: 2 }
    };

    assert.equal(esSnapshotValido(snapshot), true);
    assert.equal(esSnapshotValido({ ...snapshot, murosActivos: [] }), true);
    assert.equal(
        esSnapshotValido({ ...snapshot, eventoOleada: { secuencia: 4, oleada: 9 } }),
        true
    );
});

test('esSnapshotValido rechaza muros activos o avisos de oleada mal formados', () => {
    const valido = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {}
    };

    assert.equal(esSnapshotValido({ ...valido, murosActivos: null }), false);
    assert.equal(esSnapshotValido({ ...valido, murosActivos: '0,1' }), false);
    assert.equal(esSnapshotValido({ ...valido, murosActivos: [0, -1] }), false);
    assert.equal(esSnapshotValido({ ...valido, murosActivos: [0, 1.5] }), false);
    assert.equal(esSnapshotValido({ ...valido, murosActivos: ['0'] }), false);

    assert.equal(esSnapshotValido({ ...valido, eventoOleada: null }), false);
    assert.equal(esSnapshotValido({ ...valido, eventoOleada: {} }), false);
    assert.equal(
        esSnapshotValido({ ...valido, eventoOleada: { secuencia: 0, oleada: 2 } }),
        false
    );
    assert.equal(
        esSnapshotValido({ ...valido, eventoOleada: { secuencia: 1, oleada: 1 } }),
        false
    );
    assert.equal(
        esSnapshotValido({ ...valido, eventoOleada: { secuencia: 1.2, oleada: 2 } }),
        false
    );
    assert.equal(
        esSnapshotValido({ ...valido, eventoOleada: { secuencia: 1, oleada: '2' } }),
        false
    );
});

test('normalizarEntrada conserva el movimiento direccional del joystick', () => {
    const entrada = normalizarEntrada({
        direccion: 450,
        intensidad: 1.5,
        disparar: true
    });
    assert.equal(entrada.direccion, 90);
    assert.equal(entrada.intensidad, 1);
    assert.equal(entrada.disparar, true);

    const negativa = normalizarEntrada({ direccion: -90, intensidad: -0.5 });
    assert.equal(negativa.direccion, 270);
    assert.equal(negativa.intensidad, 0);

    const sinJoystick = normalizarEntrada({ adelante: true });
    assert.equal('direccion' in sinJoystick, false);
    assert.equal('intensidad' in sinJoystick, false);

    const invalida = normalizarEntrada({ direccion: 'rara', intensidad: Number.NaN });
    assert.equal('direccion' in invalida, false);
    assert.equal('intensidad' in invalida, false);
});

test('esSnapshotValido acepta secuenciaEntrada opcional bien formada', () => {
    const valido = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {}
    };

    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: 0 }), true);
    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: 12 }), true);
    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: -1 }), false);
    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: 1.5 }), false);
    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: '3' }), false);
    assert.equal(esSnapshotValido({ ...valido, secuenciaEntrada: null }), false);
});

test('esSnapshotValido limita el tamaño de los arreglos', () => {
    const valido = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {}
    };

    const enemigosDeMas = Array.from(
        { length: LIMITES_SNAPSHOT.enemigos + 1 },
        () => ({ x: 1, y: 2 })
    );
    const balasDeMas = Array.from(
        { length: LIMITES_SNAPSHOT.balas + 1 },
        () => ({ x: 0, y: 0 })
    );

    assert.equal(esSnapshotValido({ ...valido, enemigos: enemigosDeMas }), false);
    assert.equal(esSnapshotValido({ ...valido, balas: balasDeMas }), false);
    assert.equal(
        esSnapshotValido({
            ...valido,
            murosActivos: Array.from(
                { length: LIMITES_SNAPSHOT.murosActivos + 1 },
                (_, indice) => indice
            )
        }),
        false
    );
});

test('esSnapshotValido valida los enemigos y acepta su arquetipo', () => {
    const valido = {
        t: 1,
        jugadores: [],
        enemigos: [],
        balas: [],
        powerUps: [],
        hud: {}
    };

    assert.equal(
        esSnapshotValido({ ...valido, enemigos: [{ x: 1, y: 2, tipo: 'jefe', vida: 10 }] }),
        true
    );
    assert.equal(
        esSnapshotValido({ ...valido, enemigos: [{ x: 1, y: 2 }, { x: Number.NaN, y: 2 }] }),
        false
    );
    assert.equal(
        esSnapshotValido({ ...valido, enemigos: [{ x: 1, y: 2, tipo: 42 }] }),
        false
    );
});
