/**
 * Servicio de dominio: gestor de oleadas.
 *
 * Lleva el avance de las oleadas de un nivel: cuál está activa, cuántos
 * enemigos quedan y cuándo se pasa a la siguiente. No depende de Phaser ni
 * del DOM, así que el avance se puede probar de forma determinista.
 */
export class GestorOleadas {
    #oleadas;
    #indice;
    #restantes;
    #estado;

    /**
     * @param {Array<{enemigos: Array<object>}>} oleadas
     */
    constructor(oleadas = []) {
        this.#oleadas = Array.isArray(oleadas)
            ? oleadas.filter((oleada) => oleada && Array.isArray(oleada.enemigos))
            : [];
        this.#indice = -1;
        this.#restantes = 0;
        this.#estado = this.#oleadas.length > 0 ? 'pendiente' : 'victoria';
    }

    /** @returns {'pendiente'|'enCurso'|'victoria'} */
    get estado() { return this.#estado; }
    get numeroOleada() { return Math.max(0, this.#indice + 1); }
    get totalOleadas() { return this.#oleadas.length; }
    get enemigosRestantes() { return this.#restantes; }
    get hayOleadaActiva() { return this.#estado === 'enCurso'; }

    /**
     * Arranca la primera oleada con enemigos.
     * @returns {Array<object>|null} enemigos a generar, o null si no corresponde
     */
    iniciar() {
        if (this.#estado !== 'pendiente') {
            return null;
        }
        return this.#activarDesde(0);
    }

    /**
     * Registra la eliminación de un enemigo de la oleada activa.
     * @returns {boolean} true si con esta eliminación la oleada quedó completa
     */
    registrarEliminacion() {
        if (this.#estado !== 'enCurso' || this.#restantes <= 0) {
            return false;
        }

        this.#restantes -= 1;
        return this.#restantes === 0;
    }

    /**
     * Ajusta cuántos enemigos restan en la oleada activa.
     *
     * Se usa cuando quien genera la oleada decide una cantidad distinta a la
     * definida en los datos (escalado por dificultad, co-op o variantes).
     *
     * @param {number} cantidad total de enemigos vivos de la oleada
     * @returns {boolean} true si se aplicó
     */
    ajustarRestantes(cantidad) {
        if (this.#estado !== 'enCurso') {
            return false;
        }

        const total = Number.isFinite(cantidad) ? Math.floor(cantidad) : 0;
        if (total <= 0) {
            return false;
        }

        this.#restantes = total;
        return true;
    }

    /**
     * Pasa a la siguiente oleada si la actual ya está completa.
     * @returns {Array<object>|null} enemigos de la nueva oleada, o null si no hay más
     */
    siguienteOleada() {
        if (this.#estado !== 'enCurso' || this.#restantes > 0) {
            return null;
        }
        return this.#activarDesde(this.#indice + 1);
    }

    #activarDesde(indiceInicial) {
        for (let indice = indiceInicial; indice < this.#oleadas.length; indice += 1) {
            const enemigos = this.#oleadas[indice].enemigos;

            if (enemigos.length === 0) {
                continue;
            }

            this.#indice = indice;
            this.#restantes = enemigos.length;
            this.#estado = 'enCurso';
            return enemigos.slice();
        }

        this.#indice = this.#oleadas.length;
        this.#restantes = 0;
        this.#estado = 'victoria';
        return null;
    }
}
