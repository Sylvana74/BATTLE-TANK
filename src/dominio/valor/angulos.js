export function normalizarAngulo(angulo) {
    if (!Number.isFinite(angulo)) {
        return 0;
    }
    return ((angulo % 360) + 360) % 360;
}

export function diferenciaAngular(desde, hasta) {
    const normalizado = normalizarAngulo(hasta - desde);
    return normalizado > 180 ? normalizado - 360 : normalizado;
}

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
