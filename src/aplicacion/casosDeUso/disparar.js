import { Bala } from '../../dominio/entidades/bala.js';

/** Distancia desde el centro del tanque hasta la boca del cañón. */
const DISTANCIA_BOCA = 14;

/**
 * Caso de uso: Disparar.
 *
 * Coordina la intención de disparo con las reglas del arma (munición y
 * cooldown) y, si corresponde, crea la bala en la boca del cañón.
 * No depende de Phaser ni del DOM.
 */
export class Disparar {
    #tanque;

    constructor({ tanque } = {}) {
        if (!tanque) {
            throw new Error('Disparar requiere un tanque');
        }
        this.#tanque = tanque;
    }

    /**
     * Intenta disparar con el estado de entrada actual.
     * @param {{disparar?: boolean}} estadoEntrada
     * @returns {Bala|null} la bala creada o null si no se puede disparar
     */
    ejecutar(estadoEntrada = {}) {
        if (!estadoEntrada || !estadoEntrada.disparar) {
            return null;
        }

        const arma = this.#tanque.arma;
        if (!arma.consumirDisparo()) {
            return null;
        }

        const radianes = (this.#tanque.anguloTorreta * Math.PI) / 180;
        const distancia = this.#tanque.radio + DISTANCIA_BOCA;

        return new Bala({
            x: this.#tanque.x + Math.sin(radianes) * distancia,
            y: this.#tanque.y - Math.cos(radianes) * distancia,
            angulo: this.#tanque.anguloTorreta,
            velocidad: arma.velocidadBala,
            danio: arma.danio,
            duenoId: this.#tanque.id
        });
    }

    /**
     * Ejecuta un disparo completo: una bala, o tres si el arma tiene activo el
     * disparo triple (con dispersión a ambos lados).
     * @param {{disparar?: boolean}} estadoEntrada
     * @returns {Bala[]} balas creadas (vacío si no se puede disparar)
     */
    ejecutarSalva(estadoEntrada = {}) {
        const bala = this.ejecutar(estadoEntrada);

        if (!bala) {
            return [];
        }

        if (!this.#tanque.arma.disparoTripleActivo) {
            return [bala];
        }

        const dispersion = 10;
        const crearDesviada = (desvio) => new Bala({
            x: bala.x,
            y: bala.y,
            angulo: bala.angulo + desvio,
            velocidad: bala.velocidad,
            danio: bala.danio,
            duenoId: bala.duenoId
        });

        return [
            bala,
            crearDesviada(-dispersion),
            crearDesviada(dispersion)
        ];
    }
}
