export const TIPOS_MEJORA = Object.freeze({
    velocidad: Object.freeze({ maximo: 5 }),
    danio: Object.freeze({ maximo: 5 }),
    cadencia: Object.freeze({ maximo: 5 }),
    blindaje: Object.freeze({ maximo: 5 })
});

export class MejorasTanque {
    #niveles;

    constructor() {
        this.#niveles = Object.fromEntries(
            Object.keys(TIPOS_MEJORA).map((tipo) => [tipo, 0])
        );
    }

    get niveles() {
        return { ...this.#niveles };
    }

    nivel(tipo) {
        return this.#niveles[tipo] ?? 0;
    }

    disponible(tipo) {
        return Boolean(TIPOS_MEJORA[tipo]) &&
            this.nivel(tipo) < TIPOS_MEJORA[tipo].maximo;
    }

    opcionesDisponibles() {
        return Object.keys(TIPOS_MEJORA).filter((tipo) => this.disponible(tipo));
    }

    aplicar(tipo, tanque) {
        if (!tanque || !this.disponible(tipo)) {
            return false;
        }

        switch (tipo) {
            case 'velocidad':
                tanque.mejorarVelocidad();
                break;
            case 'danio':
                tanque.arma.mejorarDanio();
                break;
            case 'cadencia':
                tanque.arma.mejorarCadencia();
                break;
            case 'blindaje':
                tanque.mejorarBlindaje();
                break;
            default:
                return false;
        }

        this.#niveles[tipo] += 1;
        return true;
    }
}
