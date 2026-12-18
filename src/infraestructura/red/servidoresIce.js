const RUTA_ICE = '/api/ice';
const ESPERA_MAXIMA_MS = 2500;
const REUSO_MS = 30 * 60 * 1000;
const REUSO_SIN_API_MS = 5 * 60 * 1000;
const REUSO_FALLO_MS = 60 * 1000;

export const SERVIDORES_STUN = Object.freeze([
    Object.freeze({ urls: 'stun:stun.l.google.com:19302' }),
    Object.freeze({ urls: 'stun:stun1.l.google.com:19302' }),
    Object.freeze({ urls: 'stun:stun.cloudflare.com:3478' })
]);

let recordado = { servidores: null, vence: 0 };
let pendiente = null;

export function olvidarServidoresIce() {
    recordado = { servidores: null, vence: 0 };
    pendiente = null;
}

export function normalizarServidoresIce(datos) {
    const lista = Array.isArray(datos?.iceServers) ? datos.iceServers : [];
    return lista.filter((servidor) =>
        servidor &&
        (typeof servidor.urls === 'string' || Array.isArray(servidor.urls))
    );
}

export async function obtenerServidoresIce(pedir = globalThis.fetch, ahora = Date.now()) {
    if (recordado.servidores && ahora < recordado.vence) {
        return [...recordado.servidores];
    }

    if (typeof pedir !== 'function') {
        return [...SERVIDORES_STUN];
    }

    if (pendiente?.pedir === pedir) {
        return pendiente.promesa;
    }

    const promesa = pedirIce(pedir, ahora);
    pendiente = { pedir, promesa };
    try {
        return await promesa;
    } finally {
        if (pendiente?.promesa === promesa) {
            pendiente = null;
        }
    }
}

async function pedirIce(pedir, ahora) {
    const cancelador = new AbortController();
    const temporizador = setTimeout(() => cancelador.abort(), ESPERA_MAXIMA_MS);

    try {
        const respuesta = await pedir(RUTA_ICE, { signal: cancelador.signal });
        if (!respuesta.ok) {
            const duracion = respuesta.status === 404 ? REUSO_SIN_API_MS : REUSO_FALLO_MS;
            recordado = { servidores: [...SERVIDORES_STUN], vence: ahora + duracion };
            return [...SERVIDORES_STUN];
        }
        const servidores = normalizarServidoresIce(await respuesta.json());
        if (servidores.length === 0) {
            recordado = { servidores: [...SERVIDORES_STUN], vence: ahora + REUSO_FALLO_MS };
            return [...SERVIDORES_STUN];
        }
        recordado = { servidores, vence: ahora + REUSO_MS };
        return [...servidores];
    } catch {
        return [...SERVIDORES_STUN];
    } finally {
        clearTimeout(temporizador);
    }
}
