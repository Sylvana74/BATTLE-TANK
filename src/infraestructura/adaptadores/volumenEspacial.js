/**
 * Atenuación de volumen por distancia (sonido espacial básico).
 *
 * Es una función pura para poder probarla sin navegador. La caída es
 * cuadrática: a mitad de la distancia máxima el volumen es un cuarto.
 */

/**
 * @param {number} distancia distancia entre la fuente y el oyente
 * @param {{volumenBase?: number, distanciaMaxima?: number}} opciones
 * @returns {number} volumen entre 0 y volumenBase
 */
export function calcularVolumenEspacial(distancia, {
    volumenBase = 1,
    distanciaMaxima = 720
} = {}) {
    const base = Number.isFinite(volumenBase) && volumenBase > 0 ? volumenBase : 0;
    const maxima = Number.isFinite(distanciaMaxima) && distanciaMaxima > 0
        ? distanciaMaxima
        : 720;

    if (base === 0) {
        return 0;
    }

    // Una distancia inválida no debe silenciar el sonido por error.
    if (!Number.isFinite(distancia) || distancia < 0) {
        return base;
    }

    if (distancia >= maxima) {
        return 0;
    }

    const atenuacion = 1 - distancia / maxima;
    return base * atenuacion * atenuacion;
}
