import { calcularVolumenEspacial } from './volumenEspacial.js';
import { CANALES_AUDIO, normalizarAjustes } from './ajustesAudio.js';

const GANANCIA_MUSICA = 0.6;
const VOLUMEN_MOTOR = 0.28;
const DISTANCIA_MAXIMA_AUDIO = 720;
const CLAVE_ALMACENAMIENTO = 'battleTank.ajustesAudio';

function cargarAjustes() {
    try {
        const guardado = globalThis.localStorage?.getItem(CLAVE_ALMACENAMIENTO);
        return normalizarAjustes(guardado ? JSON.parse(guardado) : {});
    } catch {
        return normalizarAjustes({});
    }
}

function guardarAjustes(ajustes) {
    try {
        globalThis.localStorage?.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(ajustes));
    } catch {
        // Sin almacenamiento disponible: los ajustes viven en memoria.
    }
}

/**
 * Ajustes compartidos entre escenas y partidas: el silencio y los volúmenes
 * no se pierden al reiniciar.
 */
const estadoCompartido = { ajustes: cargarAjustes() };

/**
 * Adaptador de audio del juego.
 *
 * Reproduce samples reales con el administrador de sonido de Phaser (Web
 * Audio), aplica atenuación por distancia, separa música y efectos, y
 * mantiene la música en bucle entre escenas para que no se corte.
 */
export class AudioJuego {
    #escena;
    #musica;
    #motor;
    #escucha;

    constructor(escena) {
        this.#escena = escena;
        this.#musica = null;
        this.#motor = null;
        this.#escucha = { x: 0, y: 0 };
        this.#aplicarAjustes();
    }

    /** Copia de los ajustes actuales. */
    get ajustes() {
        return { ...estadoCompartido.ajustes };
    }

    get silenciado() {
        return estadoCompartido.ajustes.silenciado;
    }

    /**
     * Cambia el volumen de un canal.
     * @param {'general'|'musica'|'efectos'} canal
     * @param {number} valor entre 0 y 1
     * @returns {boolean} true si se aplicó
     */
    establecerVolumen(canal, valor) {
        if (!CANALES_AUDIO.includes(canal) || !Number.isFinite(valor)) {
            return false;
        }

        estadoCompartido.ajustes[canal] = Math.min(1, Math.max(0, valor));
        guardarAjustes(estadoCompartido.ajustes);
        this.#aplicarAjustes();
        return true;
    }

    /**
     * Arranca la música de fondo en bucle. Si ya estaba sonando (por ejemplo
     * tras reiniciar la escena) reutiliza la misma instancia para no cortarla.
     */
    iniciarMusica() {
        if (!this.#existe('musicaFondo')) {
            return;
        }

        const existente = this.#buscarMusicaActiva();
        if (existente) {
            this.#musica = existente;
        } else {
            this.#musica = this.#escena.sound.add('musicaFondo', {
                loop: true,
                volume: 0
            });
            this.#musica.play();
        }

        this.#aplicarAjustes();
    }

    /**
     * Actualiza la posición del oyente (el jugador) para el cálculo espacial.
     * @param {number} x
     * @param {number} y
     */
    actualizarEscucha(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }
        this.#escucha = { x, y };
    }

    /** Disparo del jugador. */
    disparo(x, y) {
        this.#reproducir('disparo', x, y, 0.8);
    }

    /** Disparo enemigo, atenuado por distancia. */
    disparoEnemigo(x, y) {
        this.#reproducir('disparo', x, y, 0.7);
    }

    /** Impacto de bala contra muro, tanque o jugador. */
    impacto(x, y) {
        this.#reproducir('impacto', x, y, 0.65);
    }

    /** Destrucción de muro, enemigo o tanque del jugador. */
    explosion(x, y) {
        this.#reproducir('explosion', x, y, 1);
    }

    /** Sonido de mejora elegida (no espacial). */
    mejora() {
        this.#reproducir('mejora', null, null, 0.8);
    }

    /** Jingle de fin de partida (no espacial). */
    finDePartida() {
        this.#reproducir('gameOver', null, null, 0.9);
    }

    /**
     * Motor del tanque: bucle continuo cuyo volumen depende de la velocidad.
     * @param {number} velocidad
     * @param {number} velocidadMaxima
     */
    motor(velocidad, velocidadMaxima = 1) {
        if (!this.#existe('motor') || estadoCompartido.ajustes.efectos <= 0) {
            this.detenerMotor();
            return;
        }

        if (!Number.isFinite(velocidad) || Math.abs(velocidad) < 5) {
            this.detenerMotor();
            return;
        }

        if (!this.#motor || !this.#motor.isPlaying) {
            this.#motor = this.#escena.sound.add('motor', { loop: true, volume: 0 });
            this.#motor.play();
        }

        const proporcion = Math.min(1, Math.abs(velocidad) / Math.max(1, velocidadMaxima));
        const volumen = Math.min(VOLUMEN_MOTOR, 0.08 + proporcion * VOLUMEN_MOTOR);
        this.#motor.setVolume(volumen * estadoCompartido.ajustes.efectos);
    }

    /** Detiene el bucle del motor. */
    detenerMotor() {
        if (!this.#motor) {
            return;
        }

        this.#motor.stop();
        this.#motor.destroy();
        this.#motor = null;
    }

    /**
     * Alterna el silencio general.
     * @returns {boolean} nuevo estado (true = silenciado)
     */
    alternarSilencio() {
        estadoCompartido.ajustes.silenciado = !estadoCompartido.ajustes.silenciado;
        guardarAjustes(estadoCompartido.ajustes);
        this.#aplicarAjustes();
        return estadoCompartido.ajustes.silenciado;
    }

    #aplicarAjustes() {
        const { general, musica, silenciado } = estadoCompartido.ajustes;
        const sonido = this.#escena.sound;

        if (sonido) {
            sonido.mute = silenciado;
            sonido.volume = general;
        }

        this.#musica?.setVolume(GANANCIA_MUSICA * musica);
    }

    #reproducir(clave, x, y, volumenBase) {
        if (!this.#existe(clave)) {
            return;
        }

        let volumen = volumenBase;

        if (Number.isFinite(x) && Number.isFinite(y)) {
            const distancia = Math.hypot(x - this.#escucha.x, y - this.#escucha.y);
            volumen = calcularVolumenEspacial(distancia, {
                volumenBase,
                distanciaMaxima: DISTANCIA_MAXIMA_AUDIO
            });
        }

        volumen *= estadoCompartido.ajustes.efectos;

        if (volumen <= 0.001) {
            return;
        }

        this.#escena.sound.play(clave, { volume: volumen });
    }

    #existe(clave) {
        return Boolean(
            this.#escena.sound &&
            this.#escena.cache?.audio?.exists?.(clave)
        );
    }

    #buscarMusicaActiva() {
        const sonidos = this.#escena.sound?.sounds;
        if (!Array.isArray(sonidos)) {
            return null;
        }

        return sonidos.find(
            (sonido) => sonido && sonido.key === 'musicaFondo' && sonido.isPlaying
        ) ?? null;
    }

    /**
     * Libera el motor. La música no se detiene a propósito: continúa entre
     * escenas para que el reinicio no la corte.
     */
    destruir() {
        this.detenerMotor();
    }
}
