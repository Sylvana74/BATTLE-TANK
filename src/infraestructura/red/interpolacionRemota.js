import { diferenciaAngular, normalizarAngulo } from '../../dominio/valor/angulos.js';

export const RAPIDEZ_SUAVIZADO = 16;
export const DISTANCIA_SALTO = 160;
export const EXTRAPOLACION_MAXIMA_S = 0.12;

export function poseDesdeSnapshot(datos = {}) {
    const pose = {};
    if (Number.isFinite(datos.x)) { pose.x = datos.x; }
    if (Number.isFinite(datos.y)) { pose.y = datos.y; }
    const casco = datos.anguloCasco ?? datos.casco;
    const torreta = datos.anguloTorreta ?? datos.torreta;
    if (Number.isFinite(casco)) { pose.anguloCasco = casco; }
    if (Number.isFinite(torreta)) { pose.anguloTorreta = torreta; }
    return pose;
}

export function vidaDesdeSnapshot(datos = {}) {
    const vida = datos.vidaActual ?? datos.vida;
    return Number.isFinite(vida) ? vida : null;
}

export function acercar(actual, objetivo, factor) {
    return actual + (objetivo - actual) * factor;
}

export function acercarAngulo(actual, objetivo, factor) {
    return normalizarAngulo(actual + diferenciaAngular(actual, objetivo) * factor);
}

export function posicionBalaExtrapolada(bala, segundos) {
    const tiempo = Math.min(Math.max(0, segundos), EXTRAPOLACION_MAXIMA_S);
    if (!Number.isFinite(bala?.v) || !Number.isFinite(bala?.angulo)) {
        return { x: bala?.x ?? 0, y: bala?.y ?? 0 };
    }
    const radianes = (bala.angulo * Math.PI) / 180;
    return {
        x: bala.x + Math.sin(radianes) * bala.v * tiempo,
        y: bala.y - Math.cos(radianes) * bala.v * tiempo
    };
}

export class InterpolacionRemota {
    #seguidos;
    #rapidez;

    constructor({ rapidez = RAPIDEZ_SUAVIZADO } = {}) {
        this.#seguidos = new Map();
        this.#rapidez = rapidez;
    }

    fijar(entidad, datos) {
        if (!entidad) {
            return;
        }
        const objetivo = poseDesdeSnapshot(datos);
        const vida = vidaDesdeSnapshot(datos);
        if (vida !== null) {
            entidad.sincronizar({ vidaActual: vida });
        }

        const anterior = this.#seguidos.get(entidad);
        const salto = !anterior ||
            !Number.isFinite(entidad.x) ||
            Math.hypot((objetivo.x ?? entidad.x) - entidad.x, (objetivo.y ?? entidad.y) - entidad.y) > DISTANCIA_SALTO;

        if (salto) {
            entidad.sincronizar(objetivo);
        }
        this.#seguidos.set(entidad, objetivo);
    }

    avanzar(dt) {
        if (!Number.isFinite(dt) || dt <= 0) {
            return;
        }
        const factor = 1 - Math.exp(-dt * this.#rapidez);

        for (const [entidad, objetivo] of this.#seguidos) {
            const pose = {};
            if (Number.isFinite(objetivo.x)) { pose.x = acercar(entidad.x, objetivo.x, factor); }
            if (Number.isFinite(objetivo.y)) { pose.y = acercar(entidad.y, objetivo.y, factor); }
            if (Number.isFinite(objetivo.anguloCasco)) {
                pose.anguloCasco = acercarAngulo(entidad.anguloCasco, objetivo.anguloCasco, factor);
            }
            if (Number.isFinite(objetivo.anguloTorreta)) {
                pose.anguloTorreta = acercarAngulo(entidad.anguloTorreta, objetivo.anguloTorreta, factor);
            }
            entidad.sincronizar(pose);
        }
    }

    quitar(entidad) {
        this.#seguidos.delete(entidad);
    }

    limpiar() {
        this.#seguidos.clear();
    }
}
