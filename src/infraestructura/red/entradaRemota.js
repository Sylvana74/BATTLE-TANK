import { entradaVacia, normalizarEntrada } from './protocoloRed.js';

export const VIGENCIA_ENTRADA_REMOTA_MS = 250;

export class EntradaRemota {
    #estado;
    #recibidoEn;

    constructor() {
        this.#estado = entradaVacia();
        this.#recibidoEn = -Infinity;
    }

    actualizar(datos, ahora = Date.now()) {
        this.#estado = normalizarEntrada(datos);
        this.#recibidoEn = datos && typeof datos === 'object' && Number.isFinite(ahora)
            ? ahora
            : -Infinity;
    }

    obtenerEstado() {
        return { ...this.#estado };
    }

    estaVigente(ahora = Date.now(), maxMs = VIGENCIA_ENTRADA_REMOTA_MS) {
        if (!Number.isFinite(ahora) || !Number.isFinite(maxMs) || maxMs < 0) {
            return false;
        }
        return ahora - this.#recibidoEn <= maxMs;
    }
}
