/**
 * Servicio de dominio: gestor de power-ups.
 *
 * Lleva el temporizador de aparición de los power-ups del mapa y el avance de
 * un ciclo fijo de tipos. Cada intervalo le pide al mundo que cree el power-up
 * siguiente; si el mundo no pudo crearlo (por ejemplo, porque ya hay el máximo
 * activo o no encontró un lugar libre), el ciclo no avanza y se reintenta el
 * mismo tipo en el próximo intervalo.
 *
 * No depende de Phaser ni del DOM: el mundo se recibe como contexto.
 */

/** Orden en el que aparecen los power-ups. */
export const CICLO_POWER_UPS = Object.freeze(['vida', 'velocidad', 'triple', 'escudo']);

/** Intervalo por defecto entre apariciones, en segundos. */
export const INTERVALO_POWER_UP = 10;

export class GestorPowerUps {
    #intervalo;
    #ciclo;
    #restante;
    #indice;

    /**
     * @param {{intervalo?: number, ciclo?: string[]}} opciones
     */
    constructor({ intervalo = INTERVALO_POWER_UP, ciclo = CICLO_POWER_UPS } = {}) {
        this.#intervalo = Number.isFinite(intervalo) && intervalo > 0
            ? intervalo
            : INTERVALO_POWER_UP;

        const tipos = Array.isArray(ciclo)
            ? ciclo.filter((tipo) => typeof tipo === 'string' && tipo)
            : [];
        this.#ciclo = tipos.length > 0 ? Object.freeze([...tipos]) : CICLO_POWER_UPS;

        this.#restante = this.#intervalo;
        this.#indice = 0;
    }

    /** Segundos entre apariciones. */
    get intervalo() { return this.#intervalo; }

    /** Segundos que faltan para el próximo intento. */
    get restante() { return this.#restante; }

    /** Tipo que se intentará crear en el próximo intervalo. */
    get tipoSiguiente() { return this.#ciclo[this.#indice % this.#ciclo.length]; }

    /**
     * Avanza el temporizador y, si corresponde, pide al mundo un power-up.
     *
     * Un dt grande no acumula apariciones: se pierde el excedente y el próximo
     * intento vuelve a esperar el intervalo completo. Así una pestaña en
     * segundo plano no llena el mapa de golpe al volver.
     *
     * @param {number} dt segundos
     * @param {{crearPowerUp?: (tipo: string) => object|null|undefined}} contexto
     * @returns {object|null} el power-up creado, o null si no hubo aparición
     */
    actualizar(dt, contexto) {
        if (!Number.isFinite(dt) || dt <= 0) {
            return null;
        }

        this.#restante -= dt;
        if (this.#restante > 0) {
            return null;
        }

        this.#restante = this.#intervalo;

        const tipo = this.tipoSiguiente;
        const creado = contexto?.crearPowerUp?.(tipo);
        if (!creado) {
            return null;
        }

        this.#indice = (this.#indice + 1) % this.#ciclo.length;
        return creado;
    }

    /** Vuelve a empezar la espera sin tocar el ciclo. */
    reiniciar() {
        this.#restante = this.#intervalo;
    }
}
