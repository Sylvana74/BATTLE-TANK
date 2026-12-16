/**
 * Puerto de entrada: contrato para leer los controles del jugador.
 *
 * El dominio y el controlador dependen de este contrato, no de los adaptadores
 * concretos de teclado o táctil. Esto respeta la inversión de dependencias.
 */
export class PuertoEntrada {
    /**
     * Devuelve el estado actual de los controles.
     * @returns {{adelante: boolean, atras: boolean, girarIzquierda: boolean, girarDerecha: boolean, disparar: boolean, recargar: boolean}}
     */
    obtenerEstado() {
        throw new Error('obtenerEstado() debe ser implementado por el adaptador');
    }

    /**
     * Libera los listeners registrados por el adaptador.
     */
    destruir() {
        // Los adaptadores que registren eventos deben liberarlos acá.
    }
}
