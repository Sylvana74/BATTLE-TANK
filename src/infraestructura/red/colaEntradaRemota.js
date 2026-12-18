import { normalizarEntrada } from './protocoloRed.js';

export const MAX_ENTRADAS_REMOTAS = 900;
export const DT_MAXIMO_ENTRADA = 0.1;

export class ColaEntradaRemota {
    #entradas;
    #maximo;
    #dtMaximo;
    #desbordada;
    #ultimoRecibidoEn;

    constructor({ maximo = MAX_ENTRADAS_REMOTAS, dtMaximo = DT_MAXIMO_ENTRADA } = {}) {
        this.#maximo = Number.isInteger(maximo) && maximo > 0 ? maximo : MAX_ENTRADAS_REMOTAS;
        this.#dtMaximo = Number.isFinite(dtMaximo) && dtMaximo > 0 ? dtMaximo : DT_MAXIMO_ENTRADA;
        this.#entradas = [];
        this.#desbordada = false;
        this.#ultimoRecibidoEn = null;
    }

    get cantidad() {
        return this.#entradas.length;
    }

    get desbordada() {
        return this.#desbordada;
    }

    encolar(datos = {}, ahora = Date.now()) {
        const tiempo = Number.isFinite(ahora) ? ahora : Date.now();
        let dt = Number.isFinite(datos?.dt)
            ? datos.dt
            : (this.#ultimoRecibidoEn === null ? 0 : (tiempo - this.#ultimoRecibidoEn) / 1000);
        this.#ultimoRecibidoEn = tiempo;
        dt = Math.min(this.#dtMaximo, Math.max(0, dt));

        const secuencia = Number.isInteger(datos?.secuencia) && datos.secuencia >= 0
            ? datos.secuencia
            : null;

        this.#entradas.push({
            secuencia,
            dt,
            entrada: normalizarEntrada(datos?.entrada)
        });

        if (this.#entradas.length > this.#maximo) {
            this.#entradas.shift();
            this.#desbordada = true;
        }
    }

    drenar(limite = Infinity) {
        const maximo = Number.isFinite(limite) && limite >= 0 ? Math.floor(limite) : Infinity;
        if (maximo < this.#entradas.length) {
            return this.#entradas.splice(0, maximo);
        }

        const entradas = this.#entradas;
        this.#entradas = [];
        return entradas;
    }

    vaciar() {
        this.#entradas = [];
        this.#desbordada = false;
        this.#ultimoRecibidoEn = null;
    }
}
