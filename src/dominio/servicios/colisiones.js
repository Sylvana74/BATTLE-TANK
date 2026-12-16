/**
 * Servicio de dominio: colisiones circulares.
 *
 * Todas las entidades que colisionan exponen x, y y radio. Las funciones son
 * puras y no dependen de Phaser ni del DOM, así que se pueden probar en Node.
 */

/**
 * Indica si un objeto puede tratarse como círculo válido.
 * @param {{x: number, y: number, radio: number}} circulo
 * @returns {boolean}
 */
function circuloValido(circulo) {
    return Boolean(circulo) &&
        Number.isFinite(circulo.x) &&
        Number.isFinite(circulo.y) &&
        Number.isFinite(circulo.radio) &&
        circulo.radio >= 0;
}

/**
 * Indica si dos círculos se superponen.
 *
 * El contacto exacto (distancia igual a la suma de radios) no cuenta como
 * colisión: no hay penetración que resolver.
 *
 * @param {{x: number, y: number, radio: number}} a
 * @param {{x: number, y: number, radio: number}} b
 * @returns {boolean}
 */
export function colisionanCirculos(a, b) {
    if (!circuloValido(a) || !circuloValido(b)) {
        return false;
    }

    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const sumaRadios = a.radio + b.radio;

    return dx * dx + dy * dy < sumaRadios * sumaRadios;
}

/**
 * Calcula la posición corregida para sacar a `movible` del solapamiento con
 * `obstaculo`, empujándolo por la normal más corta.
 *
 * @param {{x: number, y: number, radio: number}} movible
 * @param {{x: number, y: number, radio: number}} obstaculo
 * @returns {{x: number, y: number}|null} null si no hay penetración
 */
export function resolverSolapamientoCirculos(movible, obstaculo) {
    if (!circuloValido(movible) || !circuloValido(obstaculo)) {
        return null;
    }

    const dx = movible.x - obstaculo.x;
    const dy = movible.y - obstaculo.y;
    const distancia = Math.hypot(dx, dy);
    const sumaRadios = movible.radio + obstaculo.radio;
    const penetracion = sumaRadios - distancia;

    if (penetracion <= 0) {
        return null;
    }

    // Centros coincidentes: no hay normal definida. Empujamos hacia la derecha
    // para no devolver NaN.
    if (distancia === 0) {
        return { x: obstaculo.x + sumaRadios, y: obstaculo.y };
    }

    return {
        x: movible.x + (dx / distancia) * penetracion,
        y: movible.y + (dy / distancia) * penetracion
    };
}
