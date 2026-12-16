/**
 * Objeto de valor: Arma.
 *
 * Encapsula munición limitada, cadencia de disparo (cooldown) y potencia.
 * No depende de Phaser ni del DOM: el tiempo se recibe como dt en segundos.
 */
export class Arma {
    #municionMaxima;
    #municionActual;
    #cadencia;
    #cooldownRestante;
    #danio;
    #velocidadBala;
    #disparoTripleRestante;

    constructor({
        municionMaxima = 30,
        cadencia = 0.35,
        danio = 25,
        velocidadBala = 520
    } = {}) {
        this.#municionMaxima = enteroNoNegativo(municionMaxima, 30);
        this.#municionActual = this.#municionMaxima;
        this.#cadencia = numeroPositivo(cadencia, 0.35);
        this.#cooldownRestante = 0;
        this.#danio = numeroPositivo(danio, 25);
        this.#velocidadBala = numeroPositivo(velocidadBala, 520);
        this.#disparoTripleRestante = 0;
    }

    get municionActual() { return this.#municionActual; }
    get municionMaxima() { return this.#municionMaxima; }
    get cooldownRestante() { return this.#cooldownRestante; }
    get cadencia() { return this.#cadencia; }
    get danio() { return this.#danio; }
    get velocidadBala() { return this.#velocidadBala; }
    get sinMunicion() { return this.#municionActual === 0; }
    get puedeDisparar() {
        return this.#municionActual > 0 && this.#cooldownRestante <= 0;
    }
    get disparoTripleActivo() { return this.#disparoTripleRestante > 0; }
    get segundosDisparoTriple() { return this.#disparoTripleRestante; }

    /**
     * Activa el disparo triple temporal.
     * @param {number} duracion segundos
     */
    activarDisparoTriple(duracion = 5) {
        if (!Number.isFinite(duracion) || duracion <= 0) {
            return;
        }
        this.#disparoTripleRestante = Math.max(this.#disparoTripleRestante, duracion);
    }

    /**
     * Intenta consumir un disparo.
     * @returns {boolean} false si no hay munición o el arma sigue en cooldown
     */
    consumirDisparo() {
        if (!this.puedeDisparar) {
            return false;
        }

        this.#municionActual -= 1;
        this.#cooldownRestante = this.#cadencia;
        return true;
    }

    /**
     * Aumenta el daño por disparo.
     * @param {number} cantidad
     */
    mejorarDanio(cantidad = 10) {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return;
        }
        this.#danio += cantidad;
    }

    /**
     * Reduce la espera entre disparos.
     * @param {number} factor multiplicador entre 0 y 1
     */
    mejorarCadencia(factor = 0.9) {
        if (!Number.isFinite(factor) || factor <= 0 || factor >= 1) {
            return;
        }
        this.#cadencia = Math.max(0.1, this.#cadencia * factor);
    }

    /**
     * Fija la munición actual (réplica de red), entre 0 y el máximo.
     * @param {number} cantidad
     */
    ajustarMunicion(cantidad) {
        if (!Number.isFinite(cantidad)) {
            return;
        }
        this.#municionActual = Math.min(
            this.#municionMaxima,
            Math.max(0, Math.floor(cantidad))
        );
    }

    /**
     * Recarga munición sin superar el máximo.
     * @param {number} cantidad
     * @returns {number} munición efectivamente recuperada
     */
    recargar(cantidad) {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return 0;
        }

        const disponible = this.#municionMaxima - this.#municionActual;
        const recuperada = Math.min(disponible, Math.floor(cantidad));
        this.#municionActual += recuperada;
        return recuperada;
    }

    /**
     * Enfría el arma. Valores inválidos o no positivos se ignoran.
     * @param {number} dt segundos
     */
    actualizar(dt) {
        if (!Number.isFinite(dt) || dt <= 0) {
            return;
        }

        // El épsilon evita que un residuo de punto flotante (p. ej. 5e-17)
        // deje el arma bloqueada cuando el cooldown ya terminó.
        const restante = this.#cooldownRestante - dt;
        this.#cooldownRestante = restante > 1e-6 ? restante : 0;

        if (this.#disparoTripleRestante > 0) {
            this.#disparoTripleRestante = Math.max(0, this.#disparoTripleRestante - dt);
        }
    }
}

function numeroPositivo(valor, defecto) {
    return Number.isFinite(valor) && valor > 0 ? valor : defecto;
}

function enteroNoNegativo(valor, defecto) {
    if (!Number.isFinite(valor) || valor < 0) {
        return defecto;
    }
    return Math.floor(valor);
}
