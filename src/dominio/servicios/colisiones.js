function circuloValido(circulo) {
    return Boolean(circulo) &&
        Number.isFinite(circulo.x) &&
        Number.isFinite(circulo.y) &&
        Number.isFinite(circulo.radio) &&
        circulo.radio >= 0;
}

export function colisionanCirculos(a, b) {
    if (!circuloValido(a) || !circuloValido(b)) {
        return false;
    }

    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const sumaRadios = a.radio + b.radio;

    return dx * dx + dy * dy < sumaRadios * sumaRadios;
}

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

    if (distancia === 0) {
        return { x: obstaculo.x + sumaRadios, y: obstaculo.y };
    }

    return {
        x: movible.x + (dx / distancia) * penetracion,
        y: movible.y + (dy / distancia) * penetracion
    };
}
