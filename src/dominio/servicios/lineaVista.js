export function distanciaPuntoSegmento(px, py, x1, y1, x2, y2) {
    if (![px, py, x1, y1, x2, y2].every(Number.isFinite)) {
        return Infinity;
    }

    const dx = x2 - x1;
    const dy = y2 - y1;
    const largo2 = dx * dx + dy * dy;

    let t = 0;
    if (largo2 > 0) {
        t = ((px - x1) * dx + (py - y1) * dy) / largo2;
        t = Math.max(0, Math.min(1, t));
    }

    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function proyeccionEnSegmento(muro, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const largo2 = dx * dx + dy * dy;
    if (largo2 === 0) {
        return 0;
    }
    const t = ((muro.x - x1) * dx + (muro.y - y1) * dy) / largo2;
    return Math.max(0, Math.min(1, t));
}

export function muroBloqueaSegmento(muro, x1, y1, x2, y2) {
    if (
        !muro ||
        muro.activo === false ||
        !Number.isFinite(muro.x) ||
        !Number.isFinite(muro.y) ||
        !Number.isFinite(muro.radio) ||
        muro.radio <= 0
    ) {
        return false;
    }

    return distanciaPuntoSegmento(muro.x, muro.y, x1, y1, x2, y2) < muro.radio;
}

export function murosEnSegmento(x1, y1, x2, y2, muros = []) {
    if (!Array.isArray(muros) || ![x1, y1, x2, y2].every(Number.isFinite)) {
        return [];
    }

    return muros
        .filter((muro) => muroBloqueaSegmento(muro, x1, y1, x2, y2))
        .map((muro) => ({
            muro,
            t: proyeccionEnSegmento(muro, x1, y1, x2, y2)
        }))
        .sort((a, b) => a.t - b.t)
        .map((item) => item.muro);
}

export function hayLineaDeVista(x1, y1, x2, y2, muros = []) {
    return murosEnSegmento(x1, y1, x2, y2, muros).length === 0;
}
