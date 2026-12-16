/**
 * Utilidades puras de ángulos del dominio.
 *
 * Convención: 0° = arriba, sentido horario. Es independiente de la convención
 * de Phaser (0° = derecha), por lo que la conversión queda en la capa de vista.
 */

/**
 * Normaliza un ángulo al rango [0, 360).
 * @param {number} angulo
 * @returns {number}
 */
export function normalizarAngulo(angulo) {
    if (!Number.isFinite(angulo)) {
        return 0;
    }
    return ((angulo % 360) + 360) % 360;
}

/**
 * Devuelve la diferencia más corta entre dos ángulos, con signo.
 * Un resultado positivo indica giro horario; negativo, antihorario.
 * @param {number} desde
 * @param {number} hasta
 * @returns {number} diferencia en el rango [-180, 180]
 */
export function diferenciaAngular(desde, hasta) {
    const normalizado = normalizarAngulo(hasta - desde);
    return normalizado > 180 ? normalizado - 360 : normalizado;
}

/**
 * Calcula el ángulo desde un punto hacia otro, con 0° arriba y sentido horario.
 * @returns {number|null} null si los puntos coinciden o hay valores inválidos
 */
export function anguloHacia(desdeX, desdeY, hastaX, hastaY) {
    if (![desdeX, desdeY, hastaX, hastaY].every(Number.isFinite)) {
        return null;
    }

    const dx = hastaX - desdeX;
    const dy = hastaY - desdeY;
    if (dx === 0 && dy === 0) {
        return null;
    }

    return normalizarAngulo((Math.atan2(dx, -dy) * 180) / Math.PI);
}
