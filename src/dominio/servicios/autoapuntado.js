/**
 * Servicio puro de autoapuntado: elige el enemigo más cercano dentro de un
 * rango opcional. No depende de Phaser, del DOM ni del controlador.
 */

/**
 * @param {{x: number, y: number}|null|undefined} origen
 * @param {Array<{x: number, y: number, estaDestruido?: boolean}>} candidatos
 * @param {number} rango distancia máxima; Infinity o inválido = sin límite
 * @returns {{x: number, y: number}|null}
 */
export function enemigoMasCercanoEnRango(origen, candidatos, rango = Infinity) {
    if (
        !origen ||
        !Number.isFinite(origen.x) ||
        !Number.isFinite(origen.y) ||
        !Array.isArray(candidatos)
    ) {
        return null;
    }

    const limite = Number.isFinite(rango) && rango >= 0 ? rango : Infinity;
    let mejor = null;
    let mejorDistancia = Infinity;

    for (const candidato of candidatos) {
        if (
            !candidato ||
            candidato.estaDestruido ||
            !Number.isFinite(candidato.x) ||
            !Number.isFinite(candidato.y)
        ) {
            continue;
        }

        const distancia = Math.hypot(candidato.x - origen.x, candidato.y - origen.y);
        if (distancia <= limite && distancia < mejorDistancia) {
            mejorDistancia = distancia;
            mejor = candidato;
        }
    }

    return mejor;
}
