const TIPO_CONNECT = 0x10;
const TIPO_CONNACK = 0x20;
const TIPO_PUBLISH = 0x30;
const TIPO_SUBSCRIBE = 0x82;
const TIPO_PINGREQ = 0xc0;
const SEGUNDOS_KEEPALIVE = 60;
const MS_PING = 25000;

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

function largoRestante(largo) {
    const bytes = [];
    let valor = largo;
    do {
        let byte = valor % 128;
        valor = Math.floor(valor / 128);
        if (valor > 0) {
            byte |= 0x80;
        }
        bytes.push(byte);
    } while (valor > 0);
    return bytes;
}

function cadena(texto) {
    const bytes = codificador.encode(texto);
    return [bytes.length >> 8, bytes.length & 0xff, ...bytes];
}

function paquete(tipo, cuerpo) {
    return new Uint8Array([tipo, ...largoRestante(cuerpo.length), ...cuerpo]);
}

export function paqueteConexion(idCliente) {
    return paquete(TIPO_CONNECT, [
        ...cadena('MQTT'),
        4,
        0x02,
        SEGUNDOS_KEEPALIVE >> 8,
        SEGUNDOS_KEEPALIVE & 0xff,
        ...cadena(idCliente)
    ]);
}

export function paqueteSuscripcion(tema, idPaquete = 1) {
    return paquete(TIPO_SUBSCRIBE, [idPaquete >> 8, idPaquete & 0xff, ...cadena(tema), 0]);
}

export function paquetePublicacion(tema, texto) {
    return paquete(TIPO_PUBLISH, [...cadena(tema), ...codificador.encode(texto)]);
}

export function leerPaquetes(bufer) {
    const paquetes = [];
    let posicion = 0;

    while (posicion < bufer.length) {
        let multiplicador = 1;
        let largo = 0;
        let indice = posicion + 1;
        let byte;
        do {
            if (indice >= bufer.length) {
                return { paquetes, resto: bufer.slice(posicion) };
            }
            byte = bufer[indice];
            largo += (byte & 0x7f) * multiplicador;
            multiplicador *= 128;
            indice += 1;
        } while (byte & 0x80);

        if (indice + largo > bufer.length) {
            return { paquetes, resto: bufer.slice(posicion) };
        }

        paquetes.push({ tipo: bufer[posicion], cuerpo: bufer.slice(indice, indice + largo) });
        posicion = indice + largo;
    }

    return { paquetes, resto: new Uint8Array(0) };
}

export function leerPublicacion(tipo, cuerpo) {
    if ((tipo & 0xf0) !== TIPO_PUBLISH || cuerpo.length < 2) {
        return null;
    }
    const largoTema = (cuerpo[0] << 8) | cuerpo[1];
    const tema = decodificador.decode(cuerpo.slice(2, 2 + largoTema));
    const calidad = (tipo >> 1) & 0x03;
    const inicio = 2 + largoTema + (calidad > 0 ? 2 : 0);
    return { tema, texto: decodificador.decode(cuerpo.slice(inicio)) };
}

export class ClienteMqtt {
    #url;
    #crearSocket;
    #socket;
    #bufer;
    #ping;
    #alMensaje;
    #alCerrar;
    #idPaquete;

    constructor(url, { crearSocket = (direccion) => new WebSocket(direccion, ['mqtt']) } = {}) {
        this.#url = url;
        this.#crearSocket = crearSocket;
        this.#socket = null;
        this.#bufer = new Uint8Array(0);
        this.#ping = null;
        this.#alMensaje = null;
        this.#alCerrar = null;
        this.#idPaquete = 0;
    }

    get url() {
        return this.#url;
    }

    get abierto() {
        return this.#socket?.readyState === 1;
    }

    conectar(espera = 6000) {
        return new Promise((resolver, rechazar) => {
            let terminado = false;
            const terminar = (error) => {
                if (terminado) {
                    return;
                }
                terminado = true;
                clearTimeout(temporizador);
                if (error) {
                    this.cerrar();
                    rechazar(error);
                } else {
                    resolver(this);
                }
            };
            const temporizador = setTimeout(() => terminar(new Error('mqtt-tiempo')), espera);

            let socket;
            try {
                socket = this.#crearSocket(this.#url);
            } catch (error) {
                terminar(error);
                return;
            }
            this.#socket = socket;
            socket.binaryType = 'arraybuffer';

            socket.onopen = () => {
                const id = 'bt-' + Math.random().toString(36).slice(2, 12);
                socket.send(paqueteConexion(id));
            };
            socket.onerror = () => terminar(new Error('mqtt-error'));
            socket.onclose = () => {
                clearInterval(this.#ping);
                terminar(new Error('mqtt-cerrado'));
                this.#alCerrar?.();
            };
            socket.onmessage = (evento) => {
                for (const { tipo, cuerpo } of this.#recibir(evento.data)) {
                    if ((tipo & 0xf0) === TIPO_CONNACK) {
                        if (cuerpo[1] === 0) {
                            this.#ping = setInterval(() => this.#enviar(new Uint8Array([TIPO_PINGREQ, 0])), MS_PING);
                            terminar(null);
                        } else {
                            terminar(new Error('mqtt-rechazado'));
                        }
                        continue;
                    }
                    const publicacion = leerPublicacion(tipo, cuerpo);
                    if (publicacion) {
                        this.#alMensaje?.(publicacion.tema, publicacion.texto);
                    }
                }
            };
        });
    }

    alRecibir(manejador) {
        this.#alMensaje = manejador;
    }

    alCerrarse(manejador) {
        this.#alCerrar = manejador;
    }

    suscribir(tema) {
        this.#idPaquete = (this.#idPaquete % 65535) + 1;
        return this.#enviar(paqueteSuscripcion(tema, this.#idPaquete));
    }

    publicar(tema, texto) {
        return this.#enviar(paquetePublicacion(tema, texto));
    }

    cerrar() {
        clearInterval(this.#ping);
        const socket = this.#socket;
        this.#socket = null;
        if (socket) {
            socket.onclose = null;
            try {
                socket.close();
            } catch {
                return;
            }
        }
    }

    #enviar(bytes) {
        if (!this.abierto) {
            return false;
        }
        try {
            this.#socket.send(bytes);
            return true;
        } catch {
            return false;
        }
    }

    #recibir(datos) {
        const nuevos = new Uint8Array(datos);
        const unido = new Uint8Array(this.#bufer.length + nuevos.length);
        unido.set(this.#bufer);
        unido.set(nuevos, this.#bufer.length);
        const { paquetes, resto } = leerPaquetes(unido);
        this.#bufer = resto;
        return paquetes;
    }
}
