export const VERSION_PROTOCOLO = 2;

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
    PONG: 'pong',
    SALA_LLENA: 'sala-llena'
});

export function entradaVacia() {
    return {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false,
        disparar: false,
        recargar: false
    };
}

export function normalizarEntrada(datos) {
    const entrada = entradaVacia();
    if (!datos || typeof datos !== 'object') {
        return entrada;
    }

    for (const clave of Object.keys(entrada)) {
        entrada[clave] = Boolean(datos[clave]);
    }

    if (Number.isFinite(datos.angulo)) {
        entrada.angulo = ((datos.angulo % 360) + 360) % 360;
    }

    if (Number.isFinite(datos.direccion)) {
        entrada.direccion = ((datos.direccion % 360) + 360) % 360;
    }

    if (Number.isFinite(datos.intensidad)) {
        entrada.intensidad = Math.min(1, Math.max(0, datos.intensidad));
    }

    return entrada;
}

export function redondear(valor, decimales = 1) {
    if (!Number.isFinite(valor)) {
        return 0;
    }
    const factor = 10 ** Math.max(0, Math.min(3, Math.floor(decimales)));
    return Math.round(valor * factor) / factor;
}

export function crearMensaje(tipo, datos = {}) {
    return { tipo, version: VERSION_PROTOCOLO, ...datos };
}

export function serializarMensaje(mensaje) {
    try {
        return JSON.stringify(mensaje);
    } catch {
        return '';
    }
}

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

    if (
        datos.secuenciaEntrada !== undefined &&
        !(Number.isInteger(datos.secuenciaEntrada) && datos.secuenciaEntrada >= 0)
    ) {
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

    if (datos.estadoPartida !== undefined && typeof datos.estadoPartida !== 'string') {
        return false;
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
