import { Bala } from '../../dominio/entidades/bala.js';

/** Distancia desde el centro del tanque hasta la boca del cañón. */
const DISTANCIA_BOCA = 14;

/** Cantidad máxima de proyectiles por ráfaga. */
export const MAXIMO_DISPAROS_RAFAGA = 5;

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
     * Crea una bala en la boca del cañón con el ángulo indicado.
     * @param {number} angulo grados
     * @returns {Bala}
     */
    #crearBala(angulo) {
        const arma = this.#tanque.arma;
        const radianes = (angulo * Math.PI) / 180;
        const distancia = this.#tanque.radio + DISTANCIA_BOCA;

        return new Bala({
            x: this.#tanque.x + Math.sin(radianes) * distancia,
            y: this.#tanque.y - Math.cos(radianes) * distancia,
            angulo,
            velocidad: arma.velocidadBala,
            danio: arma.danio,
            duenoId: this.#tanque.id
        });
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

        return this.#crearBala(this.#tanque.anguloTorreta);
    }

    /**
     * Dispara una ráfaga simétrica consume un solo disparo del arma.
     *
     * Con `cantidad = 2` y `dispersion = 10` salen dos balas a -5° y +5°; con
     * `cantidad = 3`, a -10°, 0° y +10°. La usan los arquetipos enemigos de
     * doble cañón y el jefe.
     *
     * @param {{disparar?: boolean}} estadoEntrada
     * @param {{cantidad?: number, dispersion?: number}} opciones
     * @returns {Bala[]} balas creadas (vacío si no se puede disparar)
     */
    ejecutarRafaga(estadoEntrada = {}, { cantidad = 1, dispersion = 0 } = {}) {
        if (!estadoEntrada || !estadoEntrada.disparar) {
            return [];
        }

        if (!this.#tanque.arma.consumirDisparo()) {
            return [];
        }

        const total = Number.isFinite(cantidad)
            ? Math.max(1, Math.min(MAXIMO_DISPAROS_RAFAGA, Math.floor(cantidad)))
            : 1;
        const desvio = Number.isFinite(dispersion) && dispersion > 0 ? dispersion : 0;
        const base = this.#tanque.anguloTorreta;

        return Array.from({ length: total }, (_, indice) => {
            const offset = total === 1 ? 0 : (indice - (total - 1) / 2) * desvio;
            return this.#crearBala(base + offset);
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

        return [
            bala,
            this.#crearBala(bala.angulo - dispersion),
            this.#crearBala(bala.angulo + dispersion)
        ];
    }
}
