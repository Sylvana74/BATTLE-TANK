/**
 * Estado base del patrón Estado para la IA enemiga.
 *
 * Cada estado concreto encapsula cuándo se sale de él (evaluarTransicion) y
 * cómo se mueve el tanque mientras está activo (calcularEntrada). El contexto
 * (EnemigoIA) delega en el estado actual y reemplaza la referencia cuando
 * corresponde.
 */
export class EstadoEnemigo {
    /** Nombre estable del estado, usado para transiciones y pruebas. */
    get nombre() {
        throw new Error('nombre debe ser implementado por cada estado');
    }

    /** Se ejecuta al entrar al estado. */
    entrar() {
        // Opcional para cada estado.
    }

    /** Se ejecuta al salir del estado. */
    salir() {
        // Opcional para cada estado.
    }

    /**
     * Decide si corresponde cambiar de estado.
     * @param {import('../enemigoIA.js').EnemigoIA} enemigo
     * @param {{jugador?: {x: number, y: number}, muros?: Array<object>}} contexto
     * @returns {string|null} nombre del siguiente estado, o null para quedarse
     */
    evaluarTransicion() {
        return null;
    }

    /**
     * Calcula la entrada de control del tanque para este frame.
     * @param {import('../enemigoIA.js').EnemigoIA} enemigo
     * @param {number} dt segundos
     * @param {{jugador?: {x: number, y: number}, muros?: Array<object>}} contexto
     * @returns {{adelante: boolean, atras: boolean, girarIzquierda: boolean, girarDerecha: boolean, disparar: boolean}}
     */
    calcularEntrada() {
        throw new Error('calcularEntrada() debe ser implementado por cada estado');
    }
}
