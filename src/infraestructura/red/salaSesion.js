import { ERRORES_CANAL } from './erroresCanal.js';
import { crearCanalSegunRed } from './canalMixto.js';
import { obtenerSesion } from './sesionRed.js';
import { TIPOS_MENSAJE, crearMensaje } from './protocoloRed.js';
import { esCodigoSalaValido, generarCodigoSala, normalizarCodigoSala } from './codigoSala.js';
import { traducir } from '../../i18n/idioma.js';
import { esDificultadValida } from '../../dominio/servicios/dificultad.js';

export const ESTADOS_SALA = Object.freeze({
    INACTIVA: 'inactiva',
    CREANDO: 'creando',
    ESPERANDO_RIVAL: 'esperando-rival',
    CONECTANDO: 'conectando',
    CONECTADA: 'conectada',
    RECONECTANDO: 'reconectando',
    DESCONECTADA: 'desconectada',
    ERROR: 'error'
});

const INTERVALO_PING = 1;
const INTENTOS_CODIGO = 3;
const CLAVE_MENSAJE_INICIAL = 'sala.mensajes.inicial';

const MENSAJES_ERROR = Object.freeze({
    [ERRORES_CANAL.SIN_P2P]: 'sala.mensajes.sinP2P',
    [ERRORES_CANAL.SALA_INEXISTENTE]: 'sala.mensajes.salaInexistente',
    [ERRORES_CANAL.SALA_LLENA]: 'sala.mensajes.salaLlena',
    [ERRORES_CANAL.SIN_SERVIDOR]: 'sala.mensajes.sinServidor',
    [ERRORES_CANAL.SIN_RUTA]: 'sala.mensajes.sinRuta',
    [ERRORES_CANAL.CODIGO_OCUPADO]: 'sala.mensajes.sinServidor'
});

export class SalaSesion {
    #crearCanal;
    #generarCodigo;
    #canal;
    #estado;
    #rol;
    #codigo;
    #nivelId;
    #dificultad;
    #enPartida;
    #mensajeClave;
    #mensajeParams;
    #traductor;
    #latencia;
    #tiempoPing;
    #vista;
    #alPartida;

    constructor({ crearCanal = null, traductor = null, generarCodigo = generarCodigoSala } = {}) {
        this.#crearCanal = crearCanal;
        this.#generarCodigo = generarCodigo;
        this.#traductor = typeof traductor === 'function'
            ? traductor
            : (clave, params) => traducir(clave, 'es', params);
        this.#canal = null;
        this.#estado = ESTADOS_SALA.INACTIVA;
        this.#rol = null;
        this.#codigo = '';
        this.#nivelId = null;
        this.#dificultad = null;
        this.#enPartida = false;
        this.#mensajeClave = CLAVE_MENSAJE_INICIAL;
        this.#mensajeParams = {};
        this.#latencia = 0;
        this.#tiempoPing = 0;
        this.#vista = null;
        this.#alPartida = null;
    }

    get estado() {
        return this.#estado;
    }

    get rol() {
        return this.#rol;
    }

    get latencia() {
        return this.#latencia;
    }

    get vista() {
        const mensajeParams = { ...this.#mensajeParams };
        return {
            estado: this.#estado,
            rol: this.#rol,
            codigo: this.#codigo,
            nivelId: this.#nivelId,
            dificultad: this.#dificultad,
            mensajeClave: this.#mensajeClave,
            mensajeParams,
            mensaje: this.#traducirMensaje(this.#mensajeClave, mensajeParams),
            latencia: this.#latencia,
            red: this.#canal?.via ?? null
        };
    }

    registrarVista(vista) {
        this.#vista = typeof vista === 'function' ? vista : null;
    }

    quitarVista(vista = null) {
        if (vista === null || this.#vista === vista) {
            this.#vista = null;
        }
    }

    registrarPartida(manejador) {
        this.#alPartida = typeof manejador === 'function' ? manejador : null;
    }

    quitarPartida(manejador = null) {
        if (manejador === null || this.#alPartida === manejador) {
            this.#alPartida = null;
        }
    }

    async crearSala() {
        this.#reiniciar();

        if (!this.#crearCanal) {
            this.#fallar('sala.mensajes.sinP2P');
            return false;
        }

        this.#rol = 'host';
        this.#estado = ESTADOS_SALA.CREANDO;
        this.#establecerMensaje('sala.mensajes.creando');
        this.#emitir();

        for (let intento = 0; intento < INTENTOS_CODIGO; intento++) {
            const codigo = this.#generarCodigo();
            const canal = this.#nuevoCanal('host');

            try {
                await canal.abrirSala(codigo);
                if (this.#canal !== canal) {
                    return false;
                }
                this.#codigo = codigo;
                this.#estado = ESTADOS_SALA.ESPERANDO_RIVAL;
                this.#establecerMensaje('sala.mensajes.salaLista');
                this.#emitir();
                return true;
            } catch (error) {
                if (this.#canal !== canal) {
                    return false;
                }
                this.#cerrarCanal();
                if (error?.tipo !== ERRORES_CANAL.CODIGO_OCUPADO) {
                    this.#fallarPorError(error);
                    return false;
                }
            }
        }

        this.#fallar('sala.mensajes.sinServidor');
        return false;
    }

    async unirse(textoCodigo) {
        this.#reiniciar();
        const codigo = normalizarCodigoSala(textoCodigo);

        if (!esCodigoSalaValido(codigo)) {
            this.#fallar('sala.mensajes.codigoInvalido');
            return false;
        }

        if (!this.#crearCanal) {
            this.#fallar('sala.mensajes.sinP2P');
            return false;
        }

        this.#rol = 'invitado';
        this.#codigo = codigo;
        this.#estado = ESTADOS_SALA.CONECTANDO;
        this.#establecerMensaje('sala.mensajes.uniendo', { codigo });
        this.#emitir();

        const canal = this.#nuevoCanal('invitado');

        try {
            await canal.unirse(codigo);
            return this.#canal === canal;
        } catch (error) {
            if (this.#canal === canal) {
                this.#cerrarCanal();
                this.#fallarPorError(error);
            }
            return false;
        }
    }

    iniciarPartida(nivelId, dificultad = null) {
        if (this.#estado !== ESTADOS_SALA.CONECTADA || this.#rol !== 'host' || !this.#canal) {
            return false;
        }

        this.#nivelId = typeof nivelId === 'string' ? nivelId : null;
        this.#dificultad = esDificultadValida(dificultad) ? dificultad : null;

        if (!this.#enviarHola()) {
            this.#establecerMensaje('sala.mensajes.errorAvisarInvitado');
            this.#emitir();
            return false;
        }

        this.#enPartida = true;
        obtenerSesion().nivelId = nivelId;
        this.#establecerMensaje('sala.mensajes.partidaIniciada');
        this.#emitir();
        return true;
    }

    reconectar() {
        this.#reiniciar();
        this.#establecerMensaje('sala.mensajes.sesionCerrada');
        this.#emitir();
    }

    cerrar() {
        this.#reiniciar();
        this.#emitir();
    }

    tick(dt) {
        if (this.#estado !== ESTADOS_SALA.CONECTADA || !this.#canal) {
            return;
        }

        this.#tiempoPing += Number.isFinite(dt) ? dt : 0;
        if (this.#tiempoPing < INTERVALO_PING) {
            return;
        }

        this.#tiempoPing = 0;
        this.#canal.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: Date.now() }));
    }

    #nuevoCanal(rol) {
        const canal = this.#crearCanal(this.#acciones());
        this.#canal = canal;
        const sesion = obtenerSesion();
        sesion.canal = canal;
        sesion.rol = rol;
        return canal;
    }

    #enviarHola() {
        return Boolean(this.#canal?.enviar(crearMensaje(TIPOS_MENSAJE.HOLA, {
            nivel: this.#nivelId,
            dificultad: this.#dificultad
        })));
    }

    #avisarJuego(evento, ...datos) {
        obtenerSesion().acciones?.[evento]?.(...datos);
    }

    #acciones() {
        return {
            alConectar: () => {
                const eraReconexion = this.#estado === ESTADOS_SALA.RECONECTANDO;
                this.#estado = ESTADOS_SALA.CONECTADA;
                if (eraReconexion) {
                    this.#establecerMensaje('sala.mensajes.reconectado');
                } else {
                    this.#establecerMensaje(this.#rol === 'host'
                        ? 'sala.mensajes.conectadosHost'
                        : 'sala.mensajes.conectadosInvitado');
                }
                if (this.#rol === 'host' && this.#enPartida) {
                    this.#enviarHola();
                }
                this.#emitir();
                this.#avisarJuego('alConectar');
            },
            alReconectando: () => {
                if (this.#estado === ESTADOS_SALA.INACTIVA) {
                    return;
                }
                this.#estado = ESTADOS_SALA.RECONECTANDO;
                this.#establecerMensaje('sala.mensajes.reconectando');
                this.#emitir();
                this.#avisarJuego('alReconectando');
            },
            alDesconectar: () => {
                if (this.#estado === ESTADOS_SALA.INACTIVA) {
                    return;
                }
                this.#estado = ESTADOS_SALA.DESCONECTADA;
                this.#establecerMensaje('sala.mensajes.desconectado');
                this.#emitir();
                this.#avisarJuego('alDesconectar');
            },
            alRechazado: () => {
                this.#cerrarCanal();
                this.#fallar('sala.mensajes.salaLlena');
            },
            alRecibir: (mensaje) => this.#recibir(mensaje)
        };
    }

    #recibir(mensaje) {
        if (!mensaje || typeof mensaje.tipo !== 'string') {
            return;
        }

        switch (mensaje.tipo) {
            case TIPOS_MENSAJE.PONG:
                if (Number.isFinite(mensaje.t)) {
                    this.#latencia = Math.max(0, Date.now() - mensaje.t);
                    this.#emitir();
                }
                this.#avisarJuego('alRecibir', mensaje);
                break;
            case TIPOS_MENSAJE.PING:
                this.#canal?.enviar(crearMensaje(TIPOS_MENSAJE.PONG, { t: mensaje.t }));
                break;
            case TIPOS_MENSAJE.HOLA:
                if (this.#enPartida) {
                    break;
                }
                if (typeof mensaje.nivel === 'string') {
                    this.#nivelId = mensaje.nivel;
                    obtenerSesion().nivelId = mensaje.nivel;
                }
                this.#dificultad = esDificultadValida(mensaje.dificultad) ? mensaje.dificultad : null;
                this.#enPartida = true;
                this.#alPartida?.(this.#nivelId, this.#dificultad);
                break;
            default:
                this.#avisarJuego('alRecibir', mensaje);
                break;
        }
    }

    #reiniciar() {
        this.#cerrarCanal();
        this.#estado = ESTADOS_SALA.INACTIVA;
        this.#rol = null;
        this.#codigo = '';
        this.#nivelId = null;
        this.#dificultad = null;
        this.#enPartida = false;
        this.#establecerMensaje(CLAVE_MENSAJE_INICIAL);
        this.#latencia = 0;
        this.#tiempoPing = 0;
    }

    #cerrarCanal() {
        const canal = this.#canal;
        this.#canal = null;

        try {
            canal?.cerrar();
        } catch {
            this.#canal = null;
        }

        const sesion = obtenerSesion();
        if (!canal || sesion.canal === canal) {
            sesion.canal = null;
            sesion.rol = null;
            sesion.nivelId = null;
        }
    }

    #fallarPorError(error) {
        this.#fallar(MENSAJES_ERROR[error?.tipo] ?? 'sala.mensajes.sinServidor');
    }

    #fallar(clave, params = {}) {
        this.#estado = ESTADOS_SALA.ERROR;
        this.#establecerMensaje(clave, params);
        this.#emitir();
    }

    #establecerMensaje(clave, params = {}) {
        this.#mensajeClave = clave;
        this.#mensajeParams = params && typeof params === 'object' ? { ...params } : {};
    }

    #traducirMensaje(clave, params) {
        try {
            return this.#traductor(clave, params);
        } catch {
            return traducir(clave, 'es', params);
        }
    }

    #emitir() {
        this.#vista?.(this.vista);
    }
}

let salaUnica = null;

function redElegida() {
    try {
        return new URLSearchParams(globalThis.location?.search ?? '').get('red');
    } catch {
        return null;
    }
}

export function obtenerSalaOnline() {
    if (!salaUnica) {
        salaUnica = new SalaSesion({
            crearCanal: (acciones) => crearCanalSegunRed(acciones, redElegida())
        });
    }
    return salaUnica;
}
