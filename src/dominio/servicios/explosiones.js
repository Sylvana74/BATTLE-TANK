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
