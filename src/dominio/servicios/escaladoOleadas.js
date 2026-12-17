/**
 * Servicio de dominio: escalado de enemigos por oleada.
 *
 * Define cuántos enemigos debería tener cada oleada de supervivencia según el
 * número de jugadores, y completa una lista de puntos de aparición usando el
 * pool del nivel y, si hace falta, variantes generadas por quien llama.
 *
 * No depende de Phaser ni del DOM.
 */

/** Tope duro de enemigos por oleada para que el mundo no se sature. */
export const TOPE_ENEMIGOS_OLEADA = 16;

/** Oleadas que dura una partida de supervivencia (la última es la del jefe). */
export const TOTAL_OLEADAS_SUPERVIVENCIA = 10;

/**
 * Enemigos de la oleada del jefe.
 *
 * Se recorta a propósito: el jefe ya concentra la presión y una horda completa
 * de escoltas volvería la pelea injusta.
 */
export const ENEMIGOS_OLEADA_JEFE = 7;

const PERFILES = Object.freeze({
    1: Object.freeze({ base: 5, porOleada: 3, tope: 11 }),
    2: Object.freeze({ base: 8, porOleada: 4, tope: 16 })
});

/**
 * Enemigos objetivo de una oleada de supervivencia.
 *
 * Individual: 5 / 8 / 11 y se queda en 11.
 * Co-op (o dos jugadores): 8 / 12 / 16, con tope 16.
 *
 * @param {number} oleada número de oleada, empezando en 1
 * @param {number} cantidadJugadores
 * @returns {number}
 */
export function objetivoEnemigosOleada(oleada = 1, cantidadJugadores = 1) {
    const numero = Math.max(1, Math.floor(Number.isFinite(oleada) ? oleada : 1));
    const perfil = cantidadJugadores >= 2 ? PERFILES[2] : PERFILES[1];
    return Math.min(perfil.tope, perfil.base + (numero - 1) * perfil.porOleada);
}

/**
 * Completa una lista de spawns hasta el objetivo.
 *
 * Respeta las definiciones originales, suma puntos del pool sin repetirlos y,
 * si el pool se queda corto, pide variantes nuevas a `crearVariante(lista)`.
 * Nunca supera `maximo`.
 *
 * @param {Array<{x: number, y: number, angulo?: number}>} definiciones
 * @param {{objetivo?: number, puntosSpawn?: Array<object>, crearVariante?: ((lista: Array<object>) => object|null)|null, maximo?: number}} opciones
 * @returns {Array<{x: number, y: number, angulo?: number}>}
 */
export function completarSpawns(definiciones = [], {
    objetivo = 0,
    puntosSpawn = [],
    crearVariante = null,
    maximo = TOPE_ENEMIGOS_OLEADA
} = {}) {
    const lista = (Array.isArray(definiciones) ? definiciones : [])
        .filter((punto) => punto && Number.isFinite(punto.x) && Number.isFinite(punto.y))
        .slice(0, maximo)
        .map((punto) => ({ ...punto }));

    const meta = Math.min(
        maximo,
        Math.max(lista.length, Number.isFinite(objetivo) ? Math.floor(objetivo) : 0)
    );
    const usados = new Set(lista.map(clavePunto));

    const agregar = (punto) => {
        if (!punto || !Number.isFinite(punto.x) || !Number.isFinite(punto.y)) {
            return false;
        }

        const clave = clavePunto(punto);
        if (usados.has(clave)) {
            return false;
        }

        usados.add(clave);
        lista.push({ ...punto });
        return true;
    };

    for (const punto of Array.isArray(puntosSpawn) ? puntosSpawn : []) {
        if (lista.length >= meta) {
            break;
        }
        agregar(punto);
    }

    let intentos = 0;
    const maximoIntentos = Math.max(1, meta) * 10;
    while (
        lista.length < meta &&
        typeof crearVariante === 'function' &&
        intentos < maximoIntentos
    ) {
        intentos += 1;
        agregar(crearVariante(lista));
    }

    return lista;
}

function clavePunto(punto) {
    return `${punto.x}:${punto.y}`;
}

/**
 * Extiende la lista de oleadas de un nivel hasta un total fijo.
 *
 * Los niveles guardan pocas oleadas de diseño; la campaña de supervivencia las
 * repite en ciclo para llegar al total (y la última se juega como oleada de
 * jefe). Las oleadas devueltas son copias: no se muta el JSON del nivel.
 *
 * @param {Array<{enemigos: Array<object>}>} oleadas
 * @param {number} total
 * @returns {Array<{enemigos: Array<object>}>}
 */
export function extenderOleadas(oleadas = [], total = TOTAL_OLEADAS_SUPERVIVENCIA) {
    const lista = (Array.isArray(oleadas) ? oleadas : [])
        .filter((oleada) => oleada && Array.isArray(oleada.enemigos) && oleada.enemigos.length > 0)
        .map((oleada) => ({
            ...oleada,
            enemigos: oleada.enemigos.map((enemigo) => ({ ...enemigo }))
        }));

    if (lista.length === 0) {
        return [];
    }

    const meta = Number.isFinite(total) && total > 0
        ? Math.floor(total)
        : TOTAL_OLEADAS_SUPERVIVENCIA;

    return Array.from({ length: meta }, (_, indice) => {
        const base = lista[indice % lista.length];
        return {
            ...base,
            enemigos: base.enemigos.map((enemigo) => ({ ...enemigo }))
        };
    });
}
