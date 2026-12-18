export class Muro {
    #x;
    #y;
    #radio;
    #tipo;
    #vidaMaxima;
    #vidaActual;
    #activo;
    #destruible;

    constructor({
        x = 0,
        y = 0,
        radio = 28,
        tipo = 'madera',
        vidaMaxima = 75,
        destruible = true
    } = {}) {
        this.#x = numeroFinito(x, 0);
        this.#y = numeroFinito(y, 0);
        this.#radio = numeroPositivo(radio, 28);
        this.#tipo = typeof tipo === 'string' && tipo ? tipo : 'madera';
        this.#vidaMaxima = numeroPositivo(vidaMaxima, 75);
        this.#vidaActual = this.#vidaMaxima;
        this.#activo = true;
        this.#destruible = Boolean(destruible);
    }

    get x() { return this.#x; }
    get y() { return this.#y; }
    get radio() { return this.#radio; }
    get tipo() { return this.#tipo; }
    get vidaActual() { return this.#vidaActual; }
    get vidaMaxima() { return this.#vidaMaxima; }
    get activo() { return this.#activo; }
    get destruible() { return this.#destruible; }
    get porcentajeVida() {
        return this.#vidaMaxima > 0 ? this.#vidaActual / this.#vidaMaxima : 0;
    }

    recibirDanio(cantidad) {
        if (!this.#activo || !this.#destruible || !Number.isFinite(cantidad) || cantidad <= 0) {
            return false;
        }

        this.#vidaActual = Math.max(0, this.#vidaActual - cantidad);

        if (this.#vidaActual === 0) {
            this.#activo = false;
            return true;
        }

        return false;
    }

    sincronizarActivo(activo) {
        this.#activo = Boolean(activo);
    }
}

function numeroFinito(valor, defecto) {
    return Number.isFinite(valor) ? valor : defecto;
}

function numeroPositivo(valor, defecto) {
    return Number.isFinite(valor) && valor > 0 ? valor : defecto;
}
