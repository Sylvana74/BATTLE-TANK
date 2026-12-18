export const FACTOR_CORRECCION_RED = 0.2;

export const UMBRAL_SALTO_RED = 160;

function puntoValido(punto) {
    return Boolean(punto) && Number.isFinite(punto.x) && Number.isFinite(punto.y);
}

export function calcularCorreccion(actual, autorizado, {
    factor = FACTOR_CORRECCION_RED,
    umbral = UMBRAL_SALTO_RED
} = {}) {
    const base = puntoValido(actual) ? actual : { x: 0, y: 0 };

    if (!puntoValido(autorizado)) {
        return { x: base.x, y: base.y, salto: false, error: 0 };
    }

    const dx = autorizado.x - base.x;
    const dy = autorizado.y - base.y;
    const error = Math.hypot(dx, dy);
    const fraccion = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : FACTOR_CORRECCION_RED;
    const limite = Number.isFinite(umbral) && umbral > 0 ? umbral : UMBRAL_SALTO_RED;

    if (error > limite) {
        return { x: autorizado.x, y: autorizado.y, salto: true, error };
    }

    return {
        x: base.x + dx * fraccion,
        y: base.y + dy * fraccion,
        salto: false,
        error
    };
}

export function entradasPendientes(buffer, ack) {
    if (!Array.isArray(buffer) || !Number.isInteger(ack) || ack < 0) {
        return { pendientes: [], cubre: true };
    }

    const pendientes = [];
    let cubre = true;
    let secuenciaEsperada = ack + 1;

    for (const item of buffer) {
        const secuencia = item?.secuencia;
        if (!Number.isInteger(secuencia) || secuencia <= ack) {
            continue;
        }
        if (secuencia !== secuenciaEsperada) {
            cubre = false;
        }
        secuenciaEsperada = secuencia + 1;
        pendientes.push(item);
    }

    return { pendientes, cubre };
}
