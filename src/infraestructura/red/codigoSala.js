/**
 * Códigos cortos de sala para la invitación P2P.
 *
 * Un código es la única credencial que se comparte con el otro jugador: seis
 * caracteres de un alfabeto sin letras o números confundibles (I, O, 0, 1).
 * 32^6 ≈ 10^9 combinaciones, suficiente para que no se cruce otra partida.
 */

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const LONGITUD_CODIGO_SALA = 6;

/**
 * Deja el código en la forma canónica: mayúsculas, sin espacios ni guiones.
 * No descarta caracteres inválidos; la validación se hace aparte para poder
 * avisar que el código no existe en lugar de recortarlo en silencio.
 * @param {string} valor
 * @returns {string}
 */
export function normalizarCodigoSala(valor) {
    if (typeof valor !== 'string') {
        return '';
    }
    return valor.toUpperCase().replace(/[\s_-]+/g, '');
}

/**
 * @param {string} codigo
 * @returns {boolean}
 */
export function esCodigoSalaValido(codigo) {
    return (
        typeof codigo === 'string' &&
        codigo.length === LONGITUD_CODIGO_SALA &&
        [...codigo].every((caracter) => ALFABETO.includes(caracter))
    );
}

/** Fuente de azar por defecto: criptográfica si el entorno la ofrece. */
function azarSeguro() {
    const cripto = globalThis.crypto;
    if (cripto?.getRandomValues) {
        return cripto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    }
    return Math.random();
}

/**
 * Genera un código de sala.
 * @param {() => number} aleatorio función que devuelve un número en [0, 1)
 * @returns {string}
 */
export function generarCodigoSala(aleatorio = azarSeguro) {
    const azar = typeof aleatorio === 'function' ? aleatorio : azarSeguro;
    let codigo = '';

    for (let i = 0; i < LONGITUD_CODIGO_SALA; i++) {
        const valor = Number(azar());
        const indice = Math.floor((Number.isFinite(valor) ? Math.min(Math.max(valor, 0), 0.999999) : 0) * ALFABETO.length);
        codigo += ALFABETO[Math.min(indice, ALFABETO.length - 1)];
    }

    return codigo;
}

/**
 * Arma el link de invitación directa a una sala (~?sala=CODIGO).
 * @param {string} codigo
 * @param {string} href URL actual de la página
 * @returns {string}
 */
export function crearEnlaceSala(codigo, href) {
    if (!esCodigoSalaValido(codigo)) {
        return typeof href === 'string' ? href : '';
    }

    try {
        const url = new URL(href);
        url.searchParams.set('sala', codigo);
        return url.toString();
    } catch {
        return typeof href === 'string' ? href : '';
    }
}
