import { ReglasModo } from './reglasModo.js';

export const ETAPAS_TUTORIAL = Object.freeze(['mover', 'retroceder', 'costado', 'disparar', 'recargar', 'listo']);

export const RADIO_LLEGADA = 70;
export const DISTANCIA_PUNTO = 300;
export const BLANCOS_TUTORIAL = 2;
export const DURACION_CIERRE = 2.5;

const MARGEN_BORDE = 80;
const HOLGURA_MURO = 50;

function limitar(valor, minimo, maximo) {
    return Math.min(maximo, Math.max(minimo, valor));
}

export function distanciaASegmento(punto, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const largo = dx * dx + dy * dy;
    const t = largo > 0
        ? Math.max(0, Math.min(1, ((punto.x - a.x) * dx + (punto.y - a.y) * dy) / largo))
        : 0;
    return Math.hypot(punto.x - (a.x + dx * t), punto.y - (a.y + dy * t));
}

export function lineaDespejada(a, b, muros = []) {
    return muros.every((muro) => distanciaASegmento(muro, a, b) > (muro.radio ?? 24) + 14);
}

export function puntoLibre(base, direcciones, { muros = [], ancho = 2400, alto = 2400, distancia = DISTANCIA_PUNTO, conVista = false } = {}) {
    const escalas = [1, 0.8, 0.6, 1.25, 0.45];

    for (const escala of escalas) {
        for (const direccion of direcciones) {
            const x = limitar(base.x + direccion.x * distancia * escala, MARGEN_BORDE, ancho - MARGEN_BORDE);
            const y = limitar(base.y + direccion.y * distancia * escala, MARGEN_BORDE, alto - MARGEN_BORDE);
            const libre = muros.every((muro) =>
                Math.hypot(muro.x - x, muro.y - y) > (muro.radio ?? 24) + HOLGURA_MURO
            );
            const lejos = Math.hypot(x - base.x, y - base.y) > RADIO_LLEGADA * 1.6;
            const visible = !conVista || lineaDespejada(base, { x, y }, muros);
            if (libre && lejos && visible) {
                return { x: Math.round(x), y: Math.round(y) };
            }
        }
    }

    const direccion = direcciones[0];
    return {
        x: Math.round(limitar(base.x + direccion.x * distancia, MARGEN_BORDE, ancho - MARGEN_BORDE)),
        y: Math.round(limitar(base.y + direccion.y * distancia, MARGEN_BORDE, alto - MARGEN_BORDE))
    };
}

export class ReglasTutorial extends ReglasModo {
    #indice;
    #puntos;
    #blancosRestantes;
    #cierre;
    #terminado;
    #mundo;
    #municionAjustada;

    constructor({ mundo = { ancho: 2400, alto: 2400 } } = {}) {
        super();
        this.#municionAjustada = false;
        this.#mundo = mundo;
        this.#indice = 0;
        this.#puntos = {};
        this.#blancosRestantes = BLANCOS_TUTORIAL;
        this.#cierre = DURACION_CIERRE;
        this.#terminado = false;
    }

    get id() {
        return 'tutorial';
    }

    get nombre() {
        return 'Tutorial';
    }

    get etapa() {
        return ETAPAS_TUTORIAL[this.#indice];
    }

    get terminado() {
        return this.#terminado;
    }

    get enemigosQuietos() {
        return true;
    }

    iniciar(contexto) {
        const inicio = contexto.spawnJugador ?? { x: this.#mundo.ancho / 2, y: this.#mundo.alto / 2 };
        const opciones = { muros: contexto.muros ?? [], ancho: this.#mundo.ancho, alto: this.#mundo.alto };

        const a = puntoLibre(inicio, [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }], opciones);
        const b = puntoLibre(a, [
            { x: Math.sign(inicio.x - a.x), y: Math.sign(inicio.y - a.y) || 1 }
        ], { ...opciones, distancia: DISTANCIA_PUNTO * 0.8 });
        const c = puntoLibre(b, [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }], opciones);

        this.#puntos = {
            mover: { ...a, letra: 'A' },
            retroceder: { ...b, letra: 'B' },
            costado: { ...c, letra: 'C' }
        };
        return [];
    }

    objetivoActual() {
        return this.#puntos[this.etapa] ?? null;
    }

    actualizar(dt, contexto) {
        if (this.#terminado) {
            return;
        }

        const jugador = contexto.jugador;
        const objetivo = this.objetivoActual();

        if (objetivo && jugador && Math.hypot(jugador.x - objetivo.x, jugador.y - objetivo.y) <= RADIO_LLEGADA) {
            this.#avanzar(contexto);
            return;
        }

        if (this.etapa === 'recargar') {
            const arma = jugador?.arma;
            if (arma && !this.#municionAjustada) {
                this.#municionAjustada = true;
                if (arma.municionActual >= arma.municionMaxima) {
                    arma.ajustarMunicion(Math.floor(arma.municionMaxima / 2));
                }
            }
            if (arma?.recargando) {
                this.#avanzar(contexto);
            }
            return;
        }

        if (this.etapa === 'listo') {
            this.#cierre -= Number.isFinite(dt) ? dt : 0;
            if (this.#cierre <= 0) {
                this.#terminado = true;
            }
        }
    }

    #avanzar(contexto) {
        this.#indice = Math.min(ETAPAS_TUTORIAL.length - 1, this.#indice + 1);

        if (this.etapa === 'disparar') {
            this.#crearBlancos(contexto);
        }
    }

    #crearBlancos(contexto) {
        const jugador = contexto.jugador ?? { x: this.#mundo.ancho / 2, y: this.#mundo.alto / 2 };
        const opciones = { muros: contexto.muros ?? [], ancho: this.#mundo.ancho, alto: this.#mundo.alto, distancia: 260, conVista: true };
        const direcciones = [
            { x: 0, y: -1 }, { x: 0.7, y: -0.7 }, { x: 1, y: 0 }, { x: 0.7, y: 0.7 },
            { x: 0, y: 1 }, { x: -0.7, y: 0.7 }, { x: -1, y: 0 }, { x: -0.7, y: -0.7 }
        ];
        const primero = puntoLibre(jugador, direcciones, opciones);
        const restantes = direcciones.filter((direccion) => {
            const x = jugador.x + direccion.x * 260;
            const y = jugador.y + direccion.y * 260;
            return Math.hypot(x - primero.x, y - primero.y) > 180;
        });
        const segundo = puntoLibre(jugador, restantes.length > 0 ? restantes : direcciones, opciones);

        contexto.iniciarOleada?.([
            { x: primero.x, y: primero.y, angulo: 180 },
            { x: segundo.x, y: segundo.y, angulo: 180 }
        ]);
    }

    alEliminarEnemigo(contexto) {
        if (this.etapa !== 'disparar') {
            return null;
        }
        this.#blancosRestantes = Math.max(0, this.#blancosRestantes - 1);
        if (this.#blancosRestantes === 0) {
            this.#avanzar(contexto);
        }
        return null;
    }

    alEliminarJugador() {
        return { tipo: 'respawn' };
    }

    obtenerEstadoHud() {
        return {
            etapa: this.etapa,
            paso: Math.min(this.#indice + 1, ETAPAS_TUTORIAL.length - 1),
            totalPasos: ETAPAS_TUTORIAL.length - 1,
            blancosRestantes: this.#blancosRestantes,
            objetivo: this.objetivoActual()
        };
    }
}
