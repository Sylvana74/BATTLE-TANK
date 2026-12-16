const TEXTURAS_EXPLOSION = Object.freeze([
    'explosion1',
    'explosion2',
    'explosion3',
    'explosion4',
    'explosion5'
]);

const SECUENCIAS_EXPLOSION = Object.freeze({
    fuego: Object.freeze(['explosion1', 'explosion2', 'explosion3', 'explosion4', 'explosion5']),
    humo: Object.freeze(['explosionSmoke1', 'explosionSmoke2', 'explosionSmoke3', 'explosionSmoke4', 'explosionSmoke5'])
});

/**
 * Adaptador de efectos visuales de impacto.
 *
 * Gestiona partículas simples (fragmentos de explosión que se desvanecen) y
 * una sacudida leve de cámara. No contiene reglas de juego: recibe posiciones
 * ya resueltas por el controlador.
 */
export class EfectosImpacto {
    #escena;
    #particulas;
    #destellos;
    #secuencias;

    constructor(escena) {
        this.#escena = escena;
        this.#particulas = [];
        this.#destellos = [];
        this.#secuencias = [];
    }

    /**
     * Reproduce la secuencia de frames de una explosión.
     * @param {number} x
     * @param {number} y
     * @param {'fuego'|'humo'} tipo
     */
    crearSecuenciaExplosion(x, y, tipo = 'fuego') {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }

        const frames = SECUENCIAS_EXPLOSION[tipo] ?? SECUENCIAS_EXPLOSION.fuego;
        const esHumo = tipo === 'humo';

        const objeto = this.#escena.add
            .image(x, y, frames[0])
            .setDepth(21)
            .setScale(esHumo ? 0.85 : 1.2);

        this.#secuencias.push({
            objeto,
            frames,
            indice: 0,
            tiempo: 0,
            duracionFrame: esHumo ? 0.09 : 0.06
        });
    }

    /**
     * Crea el destello de boca de cañón, orientado hacia donde sale la bala.
     * @param {number} x
     * @param {number} y
     * @param {number} angulo grados, convención de dominio (0° = arriba)
     */
    crearDestelloDisparo(x, y, angulo = 0) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }

        const radianes = ((Number.isFinite(angulo) ? angulo : 0) * Math.PI) / 180;
        const objeto = this.#escena.add
            .image(x, y, 'destelloDisparo')
            .setOrigin(0.5, 1)
            .setRotation(radianes)
            .setDepth(18)
            .setScale(1)
            .setAlpha(1);

        this.#destellos.push({
            objeto,
            vida: 0.12,
            vidaMaxima: 0.12
        });
    }

    /**
     * Crea una ráfaga de partículas en un punto.
     * @param {number} x
     * @param {number} y
     * @param {{cantidad?: number, escala?: number}} opciones
     */
    crearImpacto(x, y, { cantidad = 5, escala = 0.3 } = {}) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }

        for (let i = 0; i < cantidad; i += 1) {
            const textura = TEXTURAS_EXPLOSION[
                Math.floor(Math.random() * TEXTURAS_EXPLOSION.length)
            ];
            const vida = 0.25 + Math.random() * 0.15;
            const angulo = Math.random() * Math.PI * 2;
            const rapidez = 30 + Math.random() * 80;

            const objeto = this.#escena.add
                .image(x, y, textura)
                .setDepth(20)
                .setScale(escala * (0.6 + Math.random() * 0.8))
                .setAlpha(0.9);

            this.#particulas.push({
                objeto,
                vx: Math.cos(angulo) * rapidez,
                vy: Math.sin(angulo) * rapidez,
                vida,
                vidaMaxima: vida
            });
        }
    }

    /**
     * Ráfaga más grande para cuando un muro se destruye.
     * @param {number} x
     * @param {number} y
     */
    crearDestruccion(x, y) {
        this.crearImpacto(x, y, { cantidad: 12, escala: 0.55 });
        this.crearImpacto(x, y, { cantidad: 6, escala: 0.3 });
    }

    /**
     * Sacudida leve de cámara.
     * @param {number} intensidad fracción del tamaño de cámara
     * @param {number} duracion milisegundos
     */
    sacudirCamara(intensidad = 0.004, duracion = 100) {
        const camara = this.#escena.cameras?.main;
        if (!camara || typeof camara.shake !== 'function') {
            return;
        }
        camara.shake(duracion, intensidad, true);
    }

    /**
     * Avanza la animación de partículas.
     * @param {number} dt segundos
     */
    actualizar(dt) {
        if (!Number.isFinite(dt) || dt <= 0) {
            return;
        }

        for (let i = this.#secuencias.length - 1; i >= 0; i -= 1) {
            const secuencia = this.#secuencias[i];
            secuencia.tiempo += dt;

            while (
                secuencia.tiempo >= secuencia.duracionFrame &&
                secuencia.indice < secuencia.frames.length - 1
            ) {
                secuencia.tiempo -= secuencia.duracionFrame;
                secuencia.indice += 1;
                secuencia.objeto.setTexture(secuencia.frames[secuencia.indice]);
            }

            if (
                secuencia.indice >= secuencia.frames.length - 1 &&
                secuencia.tiempo >= secuencia.duracionFrame
            ) {
                secuencia.objeto.destroy();
                this.#secuencias.splice(i, 1);
            }
        }

        for (let i = this.#destellos.length - 1; i >= 0; i -= 1) {
            const destello = this.#destellos[i];
            destello.vida -= dt;

            if (destello.vida <= 0) {
                destello.objeto.destroy();
                this.#destellos.splice(i, 1);
                continue;
            }

            const proporcion = destello.vida / destello.vidaMaxima;
            destello.objeto.setAlpha(proporcion);
            destello.objeto.setScale(1 + (1 - proporcion) * 0.4);
        }

        for (let i = this.#particulas.length - 1; i >= 0; i -= 1) {
            const particula = this.#particulas[i];
            particula.vida -= dt;

            if (particula.vida <= 0) {
                particula.objeto.destroy();
                this.#particulas.splice(i, 1);
                continue;
            }

            particula.objeto.x += particula.vx * dt;
            particula.objeto.y += particula.vy * dt;
            particula.vx *= 0.92;
            particula.vy *= 0.92;
            particula.objeto.setAlpha(particula.vida / particula.vidaMaxima);
        }
    }

    /** Destruye todas las partículas y destellos activos. */
    limpiar() {
        for (const particula of this.#particulas) {
            particula.objeto.destroy();
        }
        for (const destello of this.#destellos) {
            destello.objeto.destroy();
        }
        for (const secuencia of this.#secuencias) {
            secuencia.objeto.destroy();
        }
        this.#particulas = [];
        this.#destellos = [];
        this.#secuencias = [];
    }
}
