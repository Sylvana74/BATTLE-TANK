export const TIPOS_POWER_UP = Object.freeze(['vida', 'velocidad', 'triple', 'escudo']);

export class PowerUp {
    #tipo;
    #x;
    #y;
    #radio;
    #activo;

    constructor({
        tipo = 'vida',
        x = 0,
        y = 0,
        radio = 18
    } = {}) {
        this.#tipo = TIPOS_POWER_UP.includes(tipo) ? tipo : 'vida';
        this.#x = Number.isFinite(x) ? x : 0;
        this.#y = Number.isFinite(y) ? y : 0;
        this.#radio = Number.isFinite(radio) && radio > 0 ? radio : 18;
        this.#activo = true;
    }

    get tipo() { return this.#tipo; }
    get x() { return this.#x; }
    get y() { return this.#y; }
    get radio() { return this.#radio; }
    get activo() { return this.#activo; }

    aplicarA(tanque) {
        if (!this.#activo || !tanque) {
            return false;
        }

        switch (this.#tipo) {
            case 'vida':
                tanque.curar(30);
                break;
            case 'velocidad':
                tanque.aplicarImpulsoVelocidad(1.5, 5);
                break;
            case 'triple':
                if (!tanque.arma) {
                    return false;
                }
                tanque.arma.activarDisparoTriple(5);
                break;
            case 'escudo':
                if (typeof tanque.activarEscudo !== 'function') {
                    return false;
                }
                tanque.activarEscudo(8);
                break;
            default:
                return false;
        }

        this.#activo = false;
        return true;
    }
}
