export class GestorOleadas {
    #oleadas;
    #indice;
    #restantes;
    #estado;

    constructor(oleadas = []) {
        this.#oleadas = Array.isArray(oleadas)
            ? oleadas.filter((oleada) => oleada && Array.isArray(oleada.enemigos))
            : [];
        this.#indice = -1;
        this.#restantes = 0;
        this.#estado = this.#oleadas.length > 0 ? 'pendiente' : 'victoria';
    }

    get estado() { return this.#estado; }
    get numeroOleada() { return Math.max(0, this.#indice + 1); }
    get totalOleadas() { return this.#oleadas.length; }
    get enemigosRestantes() { return this.#restantes; }
    get hayOleadaActiva() { return this.#estado === 'enCurso'; }

    iniciar() {
        if (this.#estado !== 'pendiente') {
            return null;
        }
        return this.#activarDesde(0);
    }

    registrarEliminacion() {
        if (this.#estado !== 'enCurso' || this.#restantes <= 0) {
            return false;
        }

        this.#restantes -= 1;
        return this.#restantes === 0;
    }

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
