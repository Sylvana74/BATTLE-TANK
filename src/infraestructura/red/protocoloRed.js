/**
 * Protocolo de red del juego.
 *
 * Mensajes JSON sobre un canal de datos WebRTC:
 *  - hola:    host → invitado al conectar (nivel y versión).
 *  - entrada: invitado → host con el estado de sus controles.
 *  - estado:  host → invitado con el snapshot del mundo (30 Hz).
 *  - ping/pong: medición de ida y vuelta.
 *
 * Este módulo no depende del DOM: solo serializa y valida.
 */

import { normalizarAngulo } from '../../dominio/valor/angulos.js';

export const VERSION_PROTOCOLO = 1;

/**
 * Indica si un mensaje pertenece a esta versión del protocolo.
 *
 * Los mensajes sin `version` se aceptan por compatibilidad con clientes
 * viejos; solo se rechaza una versión explícita distinta.
 * @param {object} mensaje
 * @param {number} version
 * @returns {boolean}
 */
export function esVersionCompatible(mensaje, version = VERSION_PROTOCOLO) {
    if (!mensaje || typeof mensaje !== 'object') {
        return false;
    }
    if (mensaje.version === undefined) {
        return true;
    }
    return mensaje.version === version;
}

/**
 * Topes de los arreglos del snapshot.
 *
 * El invitado crea una entidad local por cada elemento recibido, así que un
 * mensaje enorme podría agotar la memoria: lo que exceda el tope se rechaza.
 */
export const LIMITES_SNAPSHOT = Object.freeze({
    jugadores: 4,
    enemigos: 64,
    balas: 512,
    powerUps: 32,
    murosActivos: 2048
});

export const TIPOS_MENSAJE = Object.freeze({
    HOLA: 'hola',
    ENTRADA: 'entrada',
    ESTADO: 'estado',
    PING: 'ping',
    PONG: 'pong'
});

/**
 * Estado de entrada vacío.
 *
 * Los booleanos son las acciones digitales; `direccion`/`intensidad` llevan el
 * joystick de movimiento y `apuntado` el ángulo de torreta que el invitado
 * quiere imponer en el anfitrión. `null` significa "sin intención".
 */
export function entradaVacia() {
    return {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false,
        disparar: false,
        recargar: false,
        direccion: null,
        intensidad: 0,
        apuntado: null
    };
}

/** Acciones digitales que viajan como booleanos. */
const ACCIONES_DIGITALES = Object.freeze([
    'adelante',
    'atras',
    'girarIzquierda',
    'girarDerecha',
    'disparar',
    'recargar'
]);

/**
 * Normaliza una entrada recibida: booleanos conocidos, dirección e intensidad
 * del joystick y ángulo de apuntado saneados.
 * @param {object} datos
 * @returns {{adelante: boolean, atras: boolean, girarIzquierda: boolean, girarDerecha: boolean, disparar: boolean, recargar: boolean, direccion: number|null, intensidad: number, apuntado: number|null}}
 */
export function normalizarEntrada(datos) {
    const entrada = entradaVacia();
    if (!datos || typeof datos !== 'object') {
        return entrada;
    }

    for (const clave of ACCIONES_DIGITALES) {
        entrada[clave] = Boolean(datos[clave]);
    }

    if (Number.isFinite(datos.direccion)) {
        entrada.direccion = normalizarAngulo(datos.direccion);
    }
    if (Number.isFinite(datos.intensidad)) {
        entrada.intensidad = Math.min(1, Math.max(0, datos.intensidad));
    }
    if (Number.isFinite(datos.apuntado)) {
        entrada.apuntado = normalizarAngulo(datos.apuntado);
    }

    return entrada;
}

/**
 * Redondea para achicar los snapshots sin perder precisión visible.
 * @param {number} valor
 * @param {number} decimales
 * @returns {number}
 */
export function redondear(valor, decimales = 1) {
    if (!Number.isFinite(valor)) {
        return 0;
    }
    const factor = 10 ** Math.max(0, Math.min(3, Math.floor(decimales)));
    return Math.round(valor * factor) / factor;
}

/**
 * @param {string} tipo
 * @param {object} datos
 * @returns {object}
 */
export function crearMensaje(tipo, datos = {}) {
    return { tipo, version: VERSION_PROTOCOLO, ...datos };
}

/**
 * @param {object} mensaje
 * @returns {string} JSON listo para enviar ('' si no se puede serializar)
 */
export function serializarMensaje(mensaje) {
    try {
        return JSON.stringify(mensaje);
    } catch {
        return '';
    }
}

/**
 * @param {string} texto
 * @returns {object|null} mensaje parseado o null si es inválido
 */
export function parsearMensaje(texto) {
    if (typeof texto !== 'string' || texto.length === 0) {
        return null;
    }

    try {
        const datos = JSON.parse(texto);
        if (!datos || typeof datos !== 'object' || typeof datos.tipo !== 'string') {
            return null;
        }
        return datos;
    } catch {
        return null;
    }
}

/**
 * Valida la forma mínima de un snapshot de estado.
 * @param {object} datos
 * @returns {boolean}
 */
export function esSnapshotValido(datos) {
    if (!(
        Boolean(datos) &&
        typeof datos === 'object' &&
        Number.isFinite(datos.t) &&
        Array.isArray(datos.jugadores) &&
        Array.isArray(datos.enemigos) &&
        Array.isArray(datos.balas) &&
        Array.isArray(datos.powerUps) &&
        Boolean(datos.hud) &&
        typeof datos.hud === 'object'
    )) {
        return false;
    }

    if (
        datos.jugadores.length > LIMITES_SNAPSHOT.jugadores ||
        datos.enemigos.length > LIMITES_SNAPSHOT.enemigos ||
        datos.balas.length > LIMITES_SNAPSHOT.balas ||
        datos.powerUps.length > LIMITES_SNAPSHOT.powerUps
    ) {
        return false;
    }

    const enemigosValidos = datos.enemigos.every((enemigo) =>
        Boolean(enemigo) &&
        typeof enemigo === 'object' &&
        Number.isFinite(enemigo.x) &&
        Number.isFinite(enemigo.y) &&
        (enemigo.tipo === undefined || typeof enemigo.tipo === 'string')
    );
    if (!enemigosValidos) {
        return false;
    }

    if (datos.murosActivos !== undefined) {
        const murosValidos = Array.isArray(datos.murosActivos) &&
            datos.murosActivos.length <= LIMITES_SNAPSHOT.murosActivos &&
            datos.murosActivos.every((indice) => Number.isInteger(indice) && indice >= 0);
        if (!murosValidos) {
            return false;
        }
    }

    if (datos.eventoOleada !== undefined) {
        const evento = datos.eventoOleada;
        const eventoValido = Boolean(evento) &&
            typeof evento === 'object' &&
            Number.isInteger(evento.secuencia) &&
            evento.secuencia > 0 &&
            Number.isInteger(evento.oleada) &&
            evento.oleada > 1;
        if (!eventoValido) {
            return false;
        }
    }

    return true;
}
