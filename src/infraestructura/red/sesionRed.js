/**
 * Sesión de red compartida entre reinicios de escena.
 *
 * El canal WebRTC vive fuera de la escena para que sobreviva al reinicio del
 * menú a la partida. La escena activa registra sus manejadores y los libera al
 * apagarse.
 */
const sesion = {
    canal: null,
    rol: null,
    nivelId: null,
    acciones: null
};

export function obtenerSesion() {
    return sesion;
}

/**
 * Registra los manejadores de la escena activa.
 * @param {{alConectar?: Function, alDesconectar?: Function, alRecibir?: Function}} acciones
 */
export function registrarAcciones(acciones) {
    sesion.acciones = acciones;
}

/**
 * Libera los manejadores solo si siguen siendo los de esa escena.
 * @param {object} acciones
 */
export function limpiarAcciones(acciones) {
    if (sesion.acciones === acciones) {
        sesion.acciones = null;
    }
}

/** Cierra el canal y deja la sesión vacía. */
export function cerrarSesion() {
    sesion.canal?.cerrar();
    sesion.canal = null;
    sesion.rol = null;
    sesion.nivelId = null;
    sesion.acciones = null;
}
