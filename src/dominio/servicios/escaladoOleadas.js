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
