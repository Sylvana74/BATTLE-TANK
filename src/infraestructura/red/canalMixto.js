import { CanalP2P } from './canalP2P.js';
import { CanalRespaldo } from './canalRespaldo.js';
import { ERRORES_CANAL, errorCanal } from './erroresCanal.js';

const PAUSA_RESCATE = 3000;

const ERRORES_SIN_RED =new Set([ERRORES_CANAL.SIN_SERVIDOR, ERRORES_CANAL.SIN_P2P]);

function elegirError(principal, respaldo) {
    if (respaldo?.tipo === ERRORES_CANAL.SALA_LLENA) {
        return respaldo;
    }
    if (ERRORES_SIN_RED.has(principal?.tipo) && respaldo) {
        return respaldo;
    }
    return principal ?? respaldo;
}

export class CanalApagado {
    get conectado() {
        return false;
    }

    get reconectando() {
        return false;
    }

    async abrirSala() {
        throw errorCanal(ERRORES_CANAL.SIN_SERVIDOR);
    }

    async unirse() {
        throw errorCanal(ERRORES_CANAL.SIN_SERVIDOR);
    }

    enviar() {
        return false;
    }

    presionEnvio() {
        return 0;
    }

    revisar() {}

    soltar() {}

    cerrar() {}
}

export function crearCanalSegunRed(acciones, red) {
    if (red === 'respaldo') {
        return new CanalMixto(acciones, { crearPrincipal: () => new CanalApagado() });
    }
    if (red === 'principal') {
        return new CanalMixto(acciones, { crearRespaldo: () => new CanalApagado() });
    }
    return new CanalMixto(acciones);
}

export class CanalMixto {
    #acciones;
    #principal;
    #respaldo;
    #activo;
    #rol;
    #codigo;
    #cerrado;
    #rescatando;

    constructor(acciones = {}, {
        crearPrincipal = (oyente) => new CanalP2P(oyente),
        crearRespaldo = (oyente) => new CanalRespaldo(oyente)
    } = {}) {
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#principal = crearPrincipal(this.#oyente(() => this.#principal));
        this.#respaldo = crearRespaldo(this.#oyente(() => this.#respaldo));
        this.#activo = null;
        this.#rol = null;
        this.#codigo = '';
        this.#cerrado = false;
        this.#rescatando = false;
    }

    static disponible() {
        return CanalP2P.disponible() || CanalRespaldo.disponible();
    }

    get conectado() {
        return Boolean(this.#activo?.conectado);
    }

    get reconectando() {
        return !this.conectado && Boolean(this.#activo?.reconectando || this.#rescatando);
    }

    get rol() {
        return this.#rol;
    }

    get via() {
        if (!this.#activo) {
            return null;
        }
        return this.#activo === this.#principal ? 'principal' : 'respaldo';
    }

    async abrirSala(codigo) {
        this.#prepararSesion('host', codigo);
        const respaldoListo = this.#respaldo.abrirSala(codigo).then(() => true, () => false);

        try {
            await this.#principal.abrirSala(codigo);
            return codigo;
        } catch (error) {
            if (error?.tipo === ERRORES_CANAL.CODIGO_OCUPADO) {
                this.#respaldo.cerrar();
                throw error;
            }
            if (await respaldoListo) {
                return codigo;
            }
            throw error;
        }
    }

    async unirse(codigo) {
        this.#prepararSesion('invitado', codigo);
        let errorPrincipal = null;

        try {
            await this.#principal.unirse(codigo);
            return;
        } catch (error) {
            errorPrincipal = error;
            this.#principal.soltar();
        }

        try {
            await this.#respaldo.unirse(codigo);
        } catch (errorRespaldo) {
            throw elegirError(errorPrincipal, errorRespaldo);
        }
    }

    enviar(mensaje) {
        return this.#activo?.conectado ? this.#activo.enviar(mensaje) : false;
    }

    presionEnvio() {
        return this.#activo?.presionEnvio?.() ?? 0;
    }

    revisar() {
        this.#principal.revisar();
        this.#respaldo.revisar();
    }

    soltar() {
        this.#principal.soltar();
        this.#respaldo.soltar();
        this.#activo = null;
    }

    cerrar() {
        this.#cerrado = true;
        this.#activo = null;
        this.#principal.cerrar();
        this.#respaldo.cerrar();
    }

    #prepararSesion(rol, codigo) {
        this.#rol = rol;
        this.#codigo = codigo;
        this.#cerrado = false;
        this.#activo = null;
    }

    #otro(hijo) {
        return hijo === this.#principal ? this.#respaldo : this.#principal;
    }

    #oyente(obtenerHijo) {
        return {
            alConectar: () => this.#alConectar(obtenerHijo()),
            alReconectando: () => this.#alReconectando(obtenerHijo()),
            alDesconectar: () => this.#alDesconectar(obtenerHijo()),
            alRechazado: () => {
                if (this.#cerrado) {
                    return;
                }
                this.cerrar();
                this.#acciones.alRechazado?.();
            },
            alRecibir: (mensaje) => {
                if (!this.#cerrado && obtenerHijo() === this.#activo) {
                    this.#acciones.alRecibir?.(mensaje);
                }
            }
        };
    }

    #alConectar(hijo) {
        if (this.#cerrado) {
            return;
        }
        if (this.#activo && this.#activo !== hijo && this.#activo.conectado) {
            hijo.soltar();
            return;
        }
        const otro = this.#otro(hijo);
        if (otro.reconectando || (this.#rol === 'invitado' && otro.conectado)) {
            otro.soltar();
        }
        this.#activo = hijo;
        this.#acciones.alConectar?.();
    }

    #alReconectando(hijo) {
        if (this.#cerrado || hijo !== this.#activo) {
            return;
        }
        this.#acciones.alReconectando?.();
        if (this.#rol === 'invitado') {
            this.#rescatar(this.#otro(hijo));
        }
    }

    #alDesconectar(hijo) {
        if (this.#cerrado) {
            return;
        }
        const otro = this.#otro(hijo);
        if (otro.conectado) {
            this.#activo = otro;
            return;
        }
        if (this.#rescatando || otro.reconectando) {
            return;
        }
        if (hijo === this.#activo || !this.#activo) {
            this.#acciones.alDesconectar?.();
        }
    }

    #rescatar(hijo) {
        if (this.#rescatando || hijo.conectado) {
            return;
        }
        this.#rescatando = true;
        hijo.unirse(this.#codigo)
            .catch(() => hijo.soltar())
            .finally(() => {
                this.#rescatando = false;
                if (this.#cerrado || this.conectado) {
                    return;
                }
                if (this.#activo?.reconectando) {
                    setTimeout(() => {
                        if (!this.#cerrado && !this.conectado && this.#activo?.reconectando) {
                            this.#rescatar(hijo);
                        }
                    }, PAUSA_RESCATE);
                    return;
                }
                this.#acciones.alDesconectar?.();
            });
    }
}
