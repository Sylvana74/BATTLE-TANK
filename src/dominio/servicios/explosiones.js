/**
 * Reglas de explosión en área.
 *
 * Función pura para poder probar el daño sin navegador. El daño cae
 * linealmente desde el centro hasta anularse en el borde del radio.
 */

/**
 * @param {number} distancia al centro de la explosión
 * @param {{radio?: number, danioMaximo?: number}} opciones
 * @returns {number} daño en el punto, 0 fuera del radio
 */
export function calcularDanioExplosion(distancia, {
    radio = 150,
    danioMaximo = 45
} = {}) {
    const alcance = Number.isFinite(radio) && radio > 0 ? radio : 0;
    const danio = Number.isFinite(danioMaximo) && danioMaximo > 0 ? danioMaximo : 0;

    if (alcance === 0 || danio === 0) {
        return 0;
    }

    if (!Number.isFinite(distancia) || distancia < 0 || distancia >= alcance) {
        return 0;
    }

    return danio * (1 - distancia / alcance);
}
