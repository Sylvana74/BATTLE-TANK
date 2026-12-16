import { normalizarAngulo } from '../valor/angulos.js';

/**
 * Entidad de dominio: Bala.
 *
 * Proyectil con movimiento rectilíneo uniforme. Se destruye al impactar un
 * muro, al salir del mundo o cuando se agota su vida útil. No depende de
 * Phaser ni del DOM.
 */
export class Bala {
    #x;
    #y;
    #angulo;
    #velocidad;
    #velocidadX;
    #velocidadY;
    #danio;
    #duenoId;
    #radio;
    #vidaUtilRestante;
    #activa;

    constructor({
        x = 0,
        y = 0,
        angulo = 0,        // grados, convención de dominio (0° = arriba)
        velocidad = 520,   // píxeles por segundo
        danio = 25,
        duenoId = 'jugador',
        radio = 5,
        vidaUtil = 2.5     // segundos antes de autodestruirse
    } = {}) {
        this.#x = numeroFinito(x, 0);
        this.#y = numeroFinito(y, 0);
        this.#angulo = normalizarAngulo(numeroFinito(angulo, 0));
        this.#velocidad = numeroPositivo(velocidad, 520);
        this.#danio = numeroPositivo(danio, 25);
        this.#duenoId = typeof duenoId === 'string' && duenoId ? duenoId : 'jugador';
        this.#radio = numeroPositivo(radio, 5);
        this.#vidaUtilRestante = numeroPositivo(vidaUtil, 2.5);
        this.#activa = true;

        const radianes = (this.#angulo * Math.PI) / 180;
        this.#velocidadX = Math.sin(radianes) * this.#velocidad;
        this.#velocidadY = -Math.cos(radianes) * this.#velocidad;
    }

    get x() { return this.#x; }
    get y() { return this.#y; }
    get angulo() { return this.#angulo; }
    get velocidad() { return this.#velocidad; }
    get danio() { return this.#danio; }
    get duenoId() { return this.#duenoId; }
    get radio() { return this.#radio; }
    get vidaUtilRestante() { return this.#vidaUtilRestante; }
    get activa() { return this.#activa; }

    /**
     * Avanza la bala. El dt se limita a 0.1 s para que un frame atrasado no
     * atraviese un muro de un salto.
     * @param {number} dt segundos
     */
    actualizar(dt) {
        if (!this.#activa || !Number.isFinite(dt) || dt <= 0) {
            return;
        }

        const paso = Math.min(dt, 0.1);
        this.#x += this.#velocidadX * paso;
        this.#y += this.#velocidadY * paso;
        this.#vidaUtilRestante = Math.max(0, this.#vidaUtilRestante - paso);

        if (this.#vidaUtilRestante === 0) {
            this.#activa = false;
        }
    }

    /** Marca la bala como inactiva (impacto o salida del mundo). */
    desactivar() {
        this.#activa = false;
    }

    /**
     * Indica si la bala salió de los límites del mundo.
     * @param {number} ancho
     * @param {number} alto
     * @returns {boolean}
     */
    estaFueraDe(ancho, alto) {
        if (!Number.isFinite(ancho) || !Number.isFinite(alto) || ancho <= 0 || alto <= 0) {
            return false;
        }

        return this.#x < 0 || this.#y < 0 || this.#x > ancho || this.#y > alto;
    }
}

function numeroFinito(valor, defecto) {
    return Number.isFinite(valor) ? valor : defecto;
}

function numeroPositivo(valor, defecto) {
    return Number.isFinite(valor) && valor > 0 ? valor : defecto;
}
