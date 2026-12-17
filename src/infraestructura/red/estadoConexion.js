/**
 * Política de estados de la conexión WebRTC.
 *
 * `disconnected` suele ser transitorio (cambio de red, suspensión del equipo),
 * así que no conviene cerrar la sesión al primer aviso: se espera una ventana
 * de gracia por si la conexión se recupera sola. `failed` y `closed` son
 * definitivos.
 *
 * Módulo puro: no depende del DOM ni de WebRTC, para poder testearse en Node.
 */

/** Milisegundos que se espera una conexión `disconnected` antes de darla por perdida. */
export const ESPERA_RECUPERACION_MS = 5000;

/**
 * @param {string|undefined} estado valor de `RTCPeerConnection.connectionState`
 * @returns {'conectado'|'reintentando'|'desconectado'}
 */
export function clasificarEstadoConexion(estado) {
    if (estado === 'connected') {
        return 'conectado';
    }
    if (estado === 'new' || estado === 'connecting' || estado === 'disconnected') {
        return 'reintentando';
    }
    return 'desconectado';
}

/**
 * Qué hacer ante un estado de conexión.
 * @param {string|undefined} estado
 * @param {boolean} esperaCumplida true si ya pasó la ventana de gracia
 * @returns {'nada'|'esperar'|'avisar'}
 */
export function decisionDesconexion(estado, esperaCumplida = false) {
    const clase = clasificarEstadoConexion(estado);

    if (clase === 'conectado') {
        return 'nada';
    }

    if (clase === 'desconectado') {
        return 'avisar';
    }

    return esperaCumplida ? 'avisar' : 'esperar';
}
