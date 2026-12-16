/**
 * Contrato de las reglas de un modo de juego.
 *
 * El controlador de partida es el "mundo" (tanques, balas, muros, efectos) y
 * delega en estas reglas las decisiones: cuándo aparecen enemigos, cuándo
 * termina la partida, qué mejoras se ofrecen y qué datos van al HUD.
 *
 * Las reglas no dependen de Phaser ni del DOM. Reciben un contexto con las
 * operaciones que necesitan del mundo.
 */
export class ReglasModo {
    /** Identificador estable del modo. */
    get id() {
        throw new Error('id debe ser implementado por cada modo');
    }

    /** Nombre visible del modo. */
    get nombre() {
        throw new Error('nombre debe ser implementado por cada modo');
    }

    /** @returns {'jugando'|'intermedio'|'victoria'|'derrota'} */
    get estado() {
        return 'jugando';
    }

    /**
     * Comienza el modo.
     * @param {object} contexto
     * @returns {Array<object>} enemigos iniciales a crear
     */
    iniciar() {
        return [];
    }

    /**
     * Lógica temporal del modo (respawns, aparición de power-ups, etc.).
     * @param {number} dt segundos
     * @param {object} contexto
     */
    actualizar() {
        // Opcional para cada modo.
    }

    /**
     * Se llama al destruir un enemigo.
     * @param {object} contexto
     * @returns {{tipo: string}|null} acción para el controlador
     */
    alEliminarEnemigo() {
        return null;
    }

    /**
     * Se llama al destruir el tanque del jugador.
     * @param {object} contexto
     * @returns {{tipo: string}|null} acción para el controlador
     */
    alEliminarJugador() {
        return null;
    }

    /** @returns {Array<object>} mejoras disponibles para la pantalla intermedia */
    obtenerOpcionesMejora() {
        return [];
    }

    /**
     * @param {string} tipo
     * @param {object} contexto
     * @returns {boolean}
     */
    aplicarMejora() {
        return false;
    }

    /**
     * Sale de la pantalla intermedia y retoma la partida.
     * @param {object} contexto
     * @returns {boolean}
     */
    continuar() {
        return false;
    }

    /** @returns {object} datos del modo para el HUD */
    obtenerEstadoHud() {
        return {};
    }
}
