import { Bala } from '../../dominio/entidades/bala.js';

const DISTANCIA_BOCA = 14;

export const MAXIMO_DISPAROS_RAFAGA = 5;

export class Disparar {
    #tanque;

    constructor({ tanque } = {}) {
        if (!tanque) {
            throw new Error('Disparar requiere un tanque');
        }
        this.#tanque = tanque;
    }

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
