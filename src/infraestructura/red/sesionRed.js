const sesion = {
    canal: null,
    rol: null,
    nivelId: null,
    acciones: null
};

export function obtenerSesion() {
    return sesion;
}

export function registrarAcciones(acciones) {
    sesion.acciones = acciones;
}

export function limpiarAcciones(acciones) {
    if (sesion.acciones === acciones) {
        sesion.acciones = null;
    }
}

export function cerrarSesion() {
    sesion.canal?.cerrar();
    sesion.canal = null;
    sesion.rol = null;
    sesion.nivelId = null;
    sesion.acciones = null;
}
