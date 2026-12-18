export const CICLO_POWER_UPS = Object.freeze(['vida', 'velocidad', 'triple', 'escudo']);

export const INTERVALO_POWER_UP = 10;

export class GestorPowerUps {
    #intervalo;
    #ciclo;
    #restante;
    #indice;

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

    get intervalo() { return this.#intervalo; }

    get restante() { return this.#restante; }

    get tipoSiguiente() { return this.#ciclo[this.#indice % this.#ciclo.length]; }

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

    reiniciar() {
        this.#restante = this.#intervalo;
    }
}
