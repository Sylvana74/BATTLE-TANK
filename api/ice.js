const STUN = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
];

const DURACION_CREDENCIALES_S = 86400;
const REUSO_EN_MEMORIA_MS = 6 * 60 * 60 * 1000;
const CACHE_CDN = 'public, s-maxage=3600, stale-while-revalidate=3600';

let guardado = { turn: [], vence: 0 };

function comoLista(servidores) {
    if (Array.isArray(servidores)) {
        return servidores;
    }
    return servidores ? [servidores] : [];
}

async function turnCloudflare(id, token) {
    const respuesta = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate`,
        {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ ttl: DURACION_CREDENCIALES_S })
        }
    );
    if (!respuesta.ok) {
        return [];
    }
    const datos = await respuesta.json();
    return comoLista(datos?.iceServers);
}

async function turnMetered(dominio, clave) {
    const respuesta = await fetch(
        `https://${dominio}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(clave)}`
    );
    if (!respuesta.ok) {
        return [];
    }
    return comoLista(await respuesta.json());
}

async function seguro(promesa) {
    try {
        return await promesa;
    } catch {
        return [];
    }
}

async function pedirTurn() {
    const { CLOUDFLARE_TURN_ID, CLOUDFLARE_TURN_TOKEN, METERED_DOMINIO, METERED_API_KEY } = process.env;
    const pedidos = [];

    if (CLOUDFLARE_TURN_ID && CLOUDFLARE_TURN_TOKEN) {
        pedidos.push(seguro(turnCloudflare(CLOUDFLARE_TURN_ID, CLOUDFLARE_TURN_TOKEN)));
    }
    if (METERED_DOMINIO && METERED_API_KEY) {
        pedidos.push(seguro(turnMetered(METERED_DOMINIO, METERED_API_KEY)));
    }

    const listas = await Promise.all(pedidos);
    return listas.flat().filter((servidor) => servidor && servidor.urls);
}

async function obtenerTurn() {
    const ahora = Date.now();
    if (guardado.turn.length > 0 && ahora < guardado.vence) {
        return guardado.turn;
    }

    const turn = await pedirTurn();
    if (turn.length > 0) {
        guardado = { turn, vence: ahora + REUSO_EN_MEMORIA_MS };
    }
    return turn;
}

export default async function handler(req, res) {
    const turn = await obtenerTurn();
    res.setHeader('Cache-Control', turn.length > 0 ? CACHE_CDN : 'no-store');
    res.status(200).json({ iceServers: [...STUN, ...turn], relay: turn.length > 0 });
}
