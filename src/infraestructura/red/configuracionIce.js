/**
 * Configuración de servidores ICE para WebRTC.
 *
 * STUN alcanza para los NAT domésticos típicos; TURN hace falta cuando alguno
 * de los dos peers está detrás de un NAT simétrico o una red restrictiva.
 *
 * Los TURN se inyectan sin tocar el código: antes de cargar `src/main.js`,
 * definir `window.BATTLE_TANK_ICE_SERVERS` con el formato de `iceServers` de
 * WebRTC (urls, username y credential). Por ejemplo en `index.html`:
 *
 *   window.BATTLE_TANK_ICE_SERVERS = [
 *       { urls: 'stun:stun.l.google.com:19302' },
 *       { urls: 'turn:turn.midominio.com:3478', username: 'usuario', credential: 'clave' }
 *   ];
 *
 * Este módulo es puro: no lee `window` salvo a través del parámetro `global`.
 */

/** Servidores por defecto: STUN público de Google. */
export const SERVIDORES_ICE_POR_DEFECTO = Object.freeze([
    Object.freeze({ urls: 'stun:stun.l.google.com:19302' })
]);

/**
 * Tiempo máximo de espera al gathering de ICE.
 *
 * La señalización es manual y de un solo intercambio (oferta/respuesta como
 * texto), así que no se puede aplicar trickle ICE: los candidatos tardíos no
 * tienen por dónde viajar. Por eso esperamos a que el gathering termine, con
 * margen para redes lentas o TURN.
 */
export const TIEMPO_MAXIMO_ICE_MS = 10000;

/**
 * Deja una lista de URLs válida y sin duplicados.
 * @param {string|string[]} urls
 * @returns {string[]}
 */
export function normalizarUrlsIce(urls) {
    const lista = Array.isArray(urls) ? urls : [urls];
    const vistas = new Set();

    for (const url of lista) {
        if (typeof url !== 'string') {
            continue;
        }
        const limpia = url.trim();
        if (limpia) {
            vistas.add(limpia);
        }
    }

    return [...vistas];
}

/**
 * Normaliza una lista de servidores ICE estilo WebRTC.
 *
 * Descarta entradas inválidas, acepta `urls` como texto o arreglo, copia
 * credenciales de TURN y cae a los servidores por defecto si no queda ninguna.
 * No muta la entrada.
 *
 * @param {Array<{urls?: string|string[], username?: string, credential?: string}>} lista
 * @returns {Array<{urls: string|string[], username?: string, credential?: string}>}
 */
export function normalizarServidoresIce(lista) {
    const fuente = Array.isArray(lista) ? lista : [];
    const servidores = [];

    for (const item of fuente) {
        if (!item || typeof item !== 'object') {
            continue;
        }

        const urls = normalizarUrlsIce(item.urls);
        if (urls.length === 0) {
            continue;
        }

        const servidor = { urls: urls.length === 1 ? urls[0] : urls };
        if (typeof item.username === 'string' && item.username) {
            servidor.username = item.username;
        }
        if (typeof item.credential === 'string' && item.credential) {
            servidor.credential = item.credential;
        }

        servidores.push(Object.freeze(servidor));
    }

    return servidores.length > 0
        ? servidores
        : SERVIDORES_ICE_POR_DEFECTO.map((servidor) => ({ ...servidor }));
}

/**
 * Servidores ICE efectivos: los configurados en el global o los de fábrica.
 * @param {object} global objeto con la posible configuración (window)
 * @returns {Array<object>}
 */
export function obtenerServidoresIce(global = globalThis) {
    return normalizarServidoresIce(global?.BATTLE_TANK_ICE_SERVERS);
}
