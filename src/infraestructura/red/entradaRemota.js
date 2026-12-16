import { entradaVacia, normalizarEntrada } from './protocoloRed.js';

/**
 * Entrada remota: implementa el mismo contrato que los adaptadores locales
 * (`obtenerEstado`) pero su estado llega por la red.
 */
export class EntradaRemota {
    #estado;

    constructor() {
        this.#estado = entradaVacia();
    }

    /**
     * Reemplaza el estado con el último mensaje recibido.
     * @param {object} datos
     */
    actualizar(datos) {
        this.#estado = normalizarEntrada(datos);
    }

    /** @returns {object} copia del estado actual */
    obtenerEstado() {
        return { ...this.#estado };
    }
}
