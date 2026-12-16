/**
 * Catálogo de mejoras del tanque.
 *
 * Cada entrada define cómo se muestra en la pantalla de mejoras y hasta
 * cuántas veces puede elegirse. Los efectos concretos los aplican los métodos
 * de Tanque y Arma, para que las reglas de cada entidad sigan en su lugar.
 */
export const TIPOS_MEJORA = Object.freeze({
    velocidad: Object.freeze({
        nombre: 'Velocidad',
        descripcion: '+12% de velocidad y aceleración',
        maximo: 5
    }),
    danio: Object.freeze({
        nombre: 'Daño',
        descripcion: '+10 de daño por disparo',
        maximo: 5
    }),
    cadencia: Object.freeze({
        nombre: 'Cadencia',
        descripcion: '-10% de espera entre disparos',
        maximo: 5
    }),
    blindaje: Object.freeze({
        nombre: 'Blindaje',
        descripcion: '+5 de reducción de daño',
        maximo: 5
    })
});

/**
 * Servicio de dominio: niveles de mejora de una partida.
 *
 * Acumula cuántas veces se eligió cada mejora y las aplica al tanque del
 * jugador. No depende de Phaser ni del DOM.
 */
export class MejorasTanque {
    #niveles;

    constructor() {
        this.#niveles = Object.fromEntries(
            Object.keys(TIPOS_MEJORA).map((tipo) => [tipo, 0])
        );
    }

    /** Copia de los niveles actuales por tipo. */
    get niveles() {
        return { ...this.#niveles };
    }

    /**
     * @param {string} tipo
     * @returns {number}
     */
    nivel(tipo) {
        return this.#niveles[tipo] ?? 0;
    }

    /**
     * @param {string} tipo
     * @returns {boolean} true si todavía se puede elegir
     */
    disponible(tipo) {
        return Boolean(TIPOS_MEJORA[tipo]) &&
            this.nivel(tipo) < TIPOS_MEJORA[tipo].maximo;
    }

    /** @returns {string[]} tipos que todavía se pueden elegir */
    opcionesDisponibles() {
        return Object.keys(TIPOS_MEJORA).filter((tipo) => this.disponible(tipo));
    }

    /**
     * Aplica una mejora al tanque indicado.
     * @param {string} tipo
     * @param {import('../entidades/tanque.js').Tanque} tanque
     * @returns {boolean} true si se aplicó
     */
    aplicar(tipo, tanque) {
        if (!tanque || !this.disponible(tipo)) {
            return false;
        }

        switch (tipo) {
            case 'velocidad':
                tanque.mejorarVelocidad();
                break;
            case 'danio':
                tanque.arma.mejorarDanio();
                break;
            case 'cadencia':
                tanque.arma.mejorarCadencia();
                break;
            case 'blindaje':
                tanque.mejorarBlindaje();
                break;
            default:
                return false;
        }

        this.#niveles[tipo] += 1;
        return true;
    }
}
