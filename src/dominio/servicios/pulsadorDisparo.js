export const VENTANA_TOQUE_S = 0.2;

export class PulsadorDisparo {
    #apretado;
    #anterior;
    #pendiente;
    #ventana;

    constructor({ ventana = VENTANA_TOQUE_S } = {}) {
        this.#ventana = Number.isFinite(ventana) && ventana > 0 ? ventana : VENTANA_TOQUE_S;
        this.reiniciar();
    }

    get apretado() {
        return this.#apretado;
    }

    presionar() {
        this.#apretado = true;
        this.#pendiente = this.#ventana;
    }

    soltar() {
        this.#apretado = false;
    }

    estado(dt = 0, mantenido = false) {
        const sostenido = Boolean(mantenido);
        if (sostenido && !this.#anterior) {
            this.#pendiente = this.#ventana;
        }
        this.#anterior = sostenido;

        const activo = sostenido || this.#apretado || this.#pendiente > 0;
        const paso = Number.isFinite(dt) && dt > 0 ? dt : 0;
        this.#pendiente = Math.max(0, this.#pendiente - paso);
        return activo;
    }

    confirmar() {
        this.#pendiente = 0;
    }

    reiniciar() {
        this.#apretado = false;
        this.#anterior = false;
        this.#pendiente = 0;
    }
}
