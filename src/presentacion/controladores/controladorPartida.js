import { Tanque } from '../../dominio/entidades/tanque.js';
import { Muro } from '../../dominio/entidades/muro.js';
import { Arma } from '../../dominio/valor/arma.js';
import { Disparar } from '../../aplicacion/casosDeUso/disparar.js';
import {
    colisionanCirculos,
    resolverSolapamientoCirculos
} from '../../dominio/servicios/colisiones.js';
import { calcularDanioExplosion } from '../../dominio/servicios/explosiones.js';
import { recompensarBaja } from '../../dominio/servicios/recompensas.js';
import { PowerUp } from '../../dominio/entidades/powerUp.js';
import { ReglasSupervivencia } from '../../dominio/modos/reglasSupervivencia.js';
import { ReglasDuelo } from '../../dominio/modos/reglasDuelo.js';
import { EnemigoIA } from '../../dominio/ia/enemigoIA.js';
import {
    objetivoEnemigosOleada,
    completarSpawns
} from '../../dominio/servicios/escaladoOleadas.js';
import { anguloHacia } from '../../dominio/valor/angulos.js';
import {
    EntradaTeclado,
    MAPEO_COMPLETO,
    MAPEO_JUGADOR_1,
    MAPEO_JUGADOR_2
} from '../../infraestructura/adaptadores/entradaTeclado.js';
import { EntradaTactil } from '../../infraestructura/adaptadores/entradaTactil.js';
import {
    JoystickTactil,
    movimientoDesdeVector,
    avanzarAnguloApuntado
} from '../../infraestructura/adaptadores/joystickTactil.js';
import { enemigoMasCercanoEnRango } from '../../dominio/servicios/autoapuntado.js';
import { EfectosImpacto } from '../../infraestructura/adaptadores/efectosImpacto.js';
import { EntradaRemota } from '../../infraestructura/red/entradaRemota.js';
import {
    obtenerSesion,
    registrarAcciones,
    limpiarAcciones
} from '../../infraestructura/red/sesionRed.js';
import {
    TIPOS_MENSAJE,
    crearMensaje,
    esSnapshotValido,
    redondear
} from '../../infraestructura/red/protocoloRed.js';
import { ANCHO_MUNDO, ALTO_MUNDO } from '../../configuracionJuego.js';
import { TIPOS_MURO, POWER_UPS_VISUALES } from '../datos/escenario.js';
import { crearDetectorAvisoOleada } from '../vistas/avisoOleada.js';
import { leerTutorialGuardado, guardarTutorial } from '../../i18n/idioma.js';

const RADIO_TANQUE = 38;
const RADIO_ENEMIGO = 38;
const VIDA_ENEMIGO = 75;
const MUNICION_JUGADOR = 40;
const ESCUDO_RESPAWN = 2;
const ESCALA_DIFICULTAD_OLEADA = 0.08;
const DEMORA_RESPAWN_JUGADOR = 2;
const MAX_POWER_UPS = 3;
const INTERVALO_APARICION_ENEMIGO = 1;
const MARGEN_SPAWN_ENEMIGO = 120;
const DISTANCIA_MINIMA_SPAWN_JUGADOR = 350;
const DISTANCIA_MINIMA_ENTRE_SPAWNS = 140;
const INTERVALO_ESTADO = 1 / 30;
const INTERVALO_ENTRADA = 1 / 30;
const INTERVALO_PING = 1;

/**
 * Controlador de partida: une la vista (Phaser) con el dominio (Tanque,
 * EnemigoIA, Bala, Muro, GestorOleadas, MejorasTanque) y los adaptadores de
 * entrada, colisiones y efectos.
 *
 * Mantiene el estado de la partida (jugando, pausa, menú, intermedio entre
 * oleadas, derrota o victoria) y delega las reglas en el dominio.
 */
export class ControladorPartida {
    #escena;
    #nivel;
    #tanque;
    #entradaTeclado;
    #entradaTactil;
    #joystickMovimiento;
    #joystickApuntado;
    #anguloApuntado;
    #contenedor;
    #cuerpo;
    #canon;
    #posicionPuntero;
    #disparar;
    #efectos;
    #balas;
    #muros;
    #enemigos;
    #modo;
    #modoSolicitado;
    #powerUps;
    #puntuacion;
    #estado;
    #audio;
    #jugador2;
    #entradaJugador2;
    #cantidadJugadores;
    #puntoCamara;
    #respawnJugador1;
    #rolRed;
    #entradaRemota;
    #hudRemoto;
    #balasRemotas;
    #colaEnemigos;
    #tiempoAparicionEnemigo;
    #firmaPowerUpsRemotos;
    #tiempoEnvioEstado;
    #tiempoEnvioEntrada;
    #secuenciaEntrada;
    #tiempoPing;
    #latencia;
    #manejadoresRed;
    #eventoOleada;
    #avisoOleadaPendiente;
    #ultimaOleadaIniciada;
    #detectorAvisoOleada;
    #tutorialPaso;
    #ultimaAccionTutorial;
    #bannerTutorial;
    #avisoSinMunicionPendiente;
    #intentoDisparoSinMunicionAnterior;
    #recargaHudActiva;
    #recargarPendiente;
    #bannerTutorialHTML = null;


    constructor(escena, nivel = null, audio = null, modo = 'supervivencia') {
        this.#escena = escena;
        this.#audio = audio;
        this.#modoSolicitado = modo === 'duelo'
            ? 'duelo'
            : (modo === 'coop'
                ? 'coop'
                : (modo === 'online-host' || modo === 'online-invitado'
                    ? modo
                    : 'supervivencia'));
        this.#rolRed = this.#modoSolicitado === 'online-host'
            ? 'host'
            : (this.#modoSolicitado === 'online-invitado' ? 'invitado' : null);
        this.#cantidadJugadores = this.#modoSolicitado === 'coop' || this.#rolRed ? 2 : 1;
        this.#entradaRemota = null;
        this.#hudRemoto = null;
        this.#balasRemotas = [];
        this.#colaEnemigos = [];
        this.#tiempoAparicionEnemigo = 0;
        this.#firmaPowerUpsRemotos = '';
        this.#tiempoEnvioEstado = 0;
        this.#tiempoEnvioEntrada = 0;
        this.#secuenciaEntrada = 0;
        this.#tiempoPing = 0;
        this.#latencia = 0;
        this.#manejadoresRed = null;
        this.#eventoOleada = null;
        this.#avisoOleadaPendiente = null;
        this.#ultimaOleadaIniciada = 0;
        this.#detectorAvisoOleada = crearDetectorAvisoOleada();
        this.#tutorialPaso = 0;
        this.#ultimaAccionTutorial = 0;
        this.#bannerTutorial = null;
        this.#avisoSinMunicionPendiente = false;
        this.#intentoDisparoSinMunicionAnterior = false;
        this.#recargaHudActiva = false;
        this.#recargarPendiente = false;
        this.#jugador2 = null;
        this.#entradaJugador2 = null;
        this.#puntoCamara = null;
        this.#respawnJugador1 = 0;
        this.#nivel = null;
        this.#tanque = null;
        this.#entradaTeclado = null;
        this.#entradaTactil = null;
        this.#joystickMovimiento = null;
        this.#joystickApuntado = null;
        this.#anguloApuntado = null;
        this.#contenedor = null;
        this.#cuerpo = null;
        this.#canon = null;
        this.#posicionPuntero = null;
        this.#disparar = null;
        this.#efectos = null;
        this.#balas = [];
        this.#muros = [];
        this.#enemigos = [];
        this.#modo = null;
        this.#powerUps = [];
        this.#puntuacion = 0;
        this.#estado = 'jugando';

        this.#normalizarNivel(nivel);
    }

    iniciar() {
        this.#crearEntradas();
        this.#crearTanque();
        this.#crearVista();
        this.#crearBannerTutorialHTML();
        if (this.#cantidadJugadores > 1) {
            this.#crearJugador2();
        }
        this.#crearMuros();
        this.#crearEfectos();
        this.#disparar = new Disparar({ tanque: this.#tanque });
        this.#modo = this.#crearModo();
        this.#configurarCamara();

        const enemigosIniciales = this.#modo.iniciar(this.#contextoModo());
        if (enemigosIniciales.length > 0) {
            // Pasa por la misma ruta que las demás oleadas para aplicar
            // escalado de co-op y recarga inicial.
            this.#iniciarOleada(enemigosIniciales);
        }

        this.#registrarRed();

        // Verificar si el tutorial debe mostrarse en la primera partida
        const almacenamiento = typeof window !== 'undefined' ? window.localStorage : this.#escena?.sys?.game?.localStorage;
        const tutorialGuardado = leerTutorialGuardado(almacenamiento);
        if (!tutorialGuardado || !tutorialGuardado.completado) {
            this.#mostrarTutorial();
        }
    }

    #crearModo() {
        if (this.#modoSolicitado === 'duelo') {
            return new ReglasDuelo();
        }
        return new ReglasSupervivencia(this.#nivel.oleadas);
    }

    /**
     * Operaciones que los modos pueden pedirle al mundo.
     * @returns {object}
     */
    #contextoModo() {
        return {
            jugador: this.#tanque,
            jugadores: this.#tanquesJugadores(),
            enemigos: this.#enemigos
                .filter((item) => !item.tanque.estaDestruido)
                .map((item) => item.tanque),
            muros: this.#muros
                .filter((muro) => muro.entidad.activo)
                .map((muro) => muro.entidad),
            spawnJugador: this.#nivel.jugador,
            spawnEnemigo: this.#nivel.duelo.enemigo,
            recargarMunicion: () => this.#tanque?.arma.recargar(this.#tanque.arma.municionMaxima),
            sumarPuntos: (puntos) => {
                this.#puntuacion += Math.max(0, Math.floor(Number(puntos) || 0));
            },
            iniciarOleada: (enemigos) => this.#iniciarOleada(enemigos),
            crearPowerUp: (tipo) => this.#crearPowerUp(tipo),
            revivirJugador: () => this.#revivirJugador(),
            revivirEnemigo: () => this.#revivirEnemigo()
        };
    }

    #normalizarNivel(nivel) {
        const datos = nivel && typeof nivel === 'object' ? nivel : {};
        const oleadas = Array.isArray(datos.oleadas) ? datos.oleadas : [];
        const puntosSpawn = new Map();

        for (const oleada of oleadas) {
            for (const enemigo of oleada?.enemigos ?? []) {
                if (Number.isFinite(enemigo?.x) && Number.isFinite(enemigo?.y)) {
                    puntosSpawn.set(`${enemigo.x}:${enemigo.y}`, {
                        x: enemigo.x,
                        y: enemigo.y,
                        angulo: Number.isFinite(enemigo.angulo) ? enemigo.angulo : 0
                    });
                }
            }
        }

        this.#nivel = {
            id: typeof datos.id === 'string' ? datos.id : 'sin-nivel',
            nombre: typeof datos.nombre === 'string' ? datos.nombre : 'Sin nivel',
            terreno: datos.terreno === 'desierto' ? 'desierto' : 'bosque',
            jugador: {
                x: Number.isFinite(datos.jugador?.x) ? datos.jugador.x : ANCHO_MUNDO / 2,
                y: Number.isFinite(datos.jugador?.y) ? datos.jugador.y : ALTO_MUNDO / 2
            },
            muros: Array.isArray(datos.muros) ? datos.muros : [],
            oleadas,
            puntosSpawn: [...puntosSpawn.values()],
            duelo: {
                enemigo: {
                    x: Number.isFinite(datos.duelo?.enemigo?.x)
                        ? datos.duelo.enemigo.x
                        : ANCHO_MUNDO * 0.75,
                    y: Number.isFinite(datos.duelo?.enemigo?.y)
                        ? datos.duelo.enemigo.y
                        : ALTO_MUNDO * 0.5,
                    angulo: Number.isFinite(datos.duelo?.enemigo?.angulo)
                        ? datos.duelo.enemigo.angulo
                        : 180
                }
            }
        };
    }

    #crearEntradas() {
        const dosJugadores = this.#cantidadJugadores > 1;

        this.#crearJoysticks();

        if (this.#rolRed) {
            // En red cada dispositivo juega con su propio teclado/táctil.
            this.#entradaTeclado = new EntradaTeclado(MAPEO_COMPLETO);
            this.#entradaTactil = new EntradaTactil();

            if (this.#rolRed === 'host') {
                this.#entradaRemota = new EntradaRemota();
            }
            return;
        }

        this.#entradaTeclado = new EntradaTeclado(dosJugadores ? MAPEO_JUGADOR_1 : MAPEO_COMPLETO);
        this.#entradaTactil = new EntradaTactil();

        if (dosJugadores) {
            this.#entradaJugador2 = new EntradaTeclado(MAPEO_JUGADOR_2);
        }
    }

    /**
     * Joysticks táctiles: el izquierdo orienta y avanza el tanque hacia donde
     * se inclina el dedo, y el derecho apunta la torreta y dispara al empujarlo
     * hacia el borde (Twin-Stick). Si los elementos no existen (por ejemplo en
     * las pruebas), no falla.
     */
    #crearJoysticks() {
        const movimiento = document.getElementById('joystick-movimiento');
        const apuntado = document.getElementById('joystick-apuntado');

        this.#joystickMovimiento = movimiento ? new JoystickTactil(movimiento) : null;
        this.#joystickApuntado = apuntado
            ? new JoystickTactil(apuntado, { apuntado: true })
            : null;
    }

    #crearTanque() {
        this.#tanque = new Tanque({
            x: this.#nivel.jugador.x,
            y: this.#nivel.jugador.y,
            anguloCasco: 0,
            anguloTorreta: 0,
            radio: RADIO_TANQUE,
            limites: { ancho: ANCHO_MUNDO, alto: ALTO_MUNDO },
            arma: new Arma({ municionMaxima: MUNICION_JUGADOR }),
            vidaMaxima: 100
        });
    }

    #crearVista() {
        this.#contenedor = this.#escena.add
            .container(this.#tanque.x, this.#tanque.y)
            .setDepth(10);

        this.#cuerpo = this.#escena.add.image(0, 0, 'tanqueCuerpo');
        this.#canon = this.#escena.add
            .image(0, 0, 'tanqueCanon')
            .setOrigin(0.5, 1);

        this.#contenedor.add([this.#cuerpo, this.#canon]);
        this.#contenedor.setScale(2);
    }

    #crearBannerTutorialHTML() {
        // Eliminar banner previo si existiera para evitar duplicados
        const existente = document.getElementById('banner-tutorial');
        if (existente && existente.parentNode) {
            existente.parentNode.removeChild(existente);
        }

        // Crear el banner de tutorial como elemento HTML (consistente con HUD)
        this.#bannerTutorialHTML = document.createElement('div');
        this.#bannerTutorialHTML.id = 'banner-tutorial';
        this.#bannerTutorialHTML.className = 'banner-tutorial oculta';
        this.#bannerTutorialHTML.setAttribute('aria-label', 'Tutorial');
        this.#bannerTutorialHTML.setAttribute('role', 'alert');

        const contenido = document.createElement('div');
        contenido.className = 'banner-contenido';

        const pasos = [
            { num: '1', texto: 'Paso 1/3: Mover el tanque', oculta: false },
            { num: '2', texto: 'Paso 2/3: Disparar', oculta: true },
            { num: '3', texto: 'Paso 3/3: Recargar munición (R) o tocar el indicador', oculta: true }
        ];

        for (const p of pasos) {
            const span = document.createElement('span');
            span.className = p.oculta ? 'banner-paso oculta' : 'banner-paso';
            span.setAttribute('data-paso', p.num);
            span.textContent = p.texto;
            contenido.appendChild(span);
        }

        const botonSaltar = document.createElement('button');
        botonSaltar.className = 'boton-saltar';
        botonSaltar.setAttribute('aria-label', 'Saltar / Skip tutorial');
        botonSaltar.textContent = 'Saltar / Skip';
        botonSaltar.addEventListener('click', function () {
            this.#saltarTutorial();
        }.bind(this));
        contenido.appendChild(botonSaltar);

        this.#bannerTutorialHTML.appendChild(contenido);

        // Insertar después del pista-apuntado (que está después del minimapa)
        const pistaApuntado = document.getElementById('pista-apuntado');
        if (pistaApuntado && pistaApuntado.parentNode) {
            pistaApuntado.parentNode.insertBefore(this.#bannerTutorialHTML, pistaApuntado.nextSibling);
        } else {
            document.body.appendChild(this.#bannerTutorialHTML);
        }
    }

    #mostrarTutorial() {
        if (!this.#bannerTutorialHTML) {
            return;
        }
        if (this.#tutorialPaso === 0 || this.#tutorialPaso >= 3) {
            this.#tutorialPaso = 1;
            this.#actualizarBannerPaso(1);
        }
        this.#bannerTutorialHTML.classList.remove('oculta');
        this.#bannerTutorialHTML.style.display = 'flex';
    }

    #ocultarTutorial() {
        if (!this.#bannerTutorialHTML) {
            return;
        }
        this.#bannerTutorialHTML.classList.add('oculta');
        this.#bannerTutorialHTML.style.display = 'none';
    }

    #saltarTutorial() {
        const almacenamiento = typeof window !== 'undefined' ? window.localStorage : this.#escena?.sys?.game?.localStorage;
        this.#ocultarTutorial();
        guardarTutorial(almacenamiento, true);
        this.#tutorialPaso = 0;
    }

    #actualizarTutorial(dt) {
        if (this.#tutorialPaso <= 0 || this.#tutorialPaso > 3) {
            return;
        }

        const ahora = performance.now();
        const umbral = 500;

        // Verificar si pasó suficiente tiempo desde la última acción
        if (ahora - this.#ultimaAccionTutorial < umbral) {
            return;
        }

        // Paso 1: Tanque se mueve
        if (this.#tutorialPaso === 1) {
            const entradas = this.#fusionarEntradas();
            const estaMoviendo =
                (entradas.adelante || entradas.atras || entradas.girarIzquierda || entradas.girarDerecha) &&
                !this.#tanque.estaDestruido;

            if (estaMoviendo) {
                this.#tutorialPaso = 2;
                this.#ultimaAccionTutorial = ahora;
                this.#actualizarBannerPaso(2);
            }
            return;
        }

        // Paso 2: Dispara
        if (this.#tutorialPaso === 2) {
            const entradas = this.#fusionarEntradas();
            if (entradas.disparar && this.#tanque.arma.municionActual > 0) {
                this.#tutorialPaso = 3;
                this.#ultimaAccionTutorial = ahora;
                this.#actualizarBannerPaso(3);
            }
            return;
        }

        // Paso 3: Recarga (munición baja + R presionado) O toca el indicador de munición
        if (this.#tutorialPaso === 3) {
            const entradas = this.#fusionarEntradas();
            const municionBaja = this.#tanque && this.#tanque.arma && this.#tanque.arma.municionActual <= 10;

            // Si presionó R y hay munición baja
            if (entradas.recargar && municionBaja) {
                this.#tutorialPaso = 4; // completado
                this.#guardarYOcultarTutorial();
                return;
            }

            // Si la munición se acabó sola
            if (this.#tanque && this.#tanque.arma && this.#tanque.arma.municionActual <= 0) {
                this.#tutorialPaso = 4; // completado
                this.#guardarYOcultarTutorial();
            }
        }
    }

    #actualizarBannerPaso(paso) {
        if (!this.#bannerTutorialHTML) {
            return;
        }

        const spans = this.#bannerTutorialHTML.querySelectorAll('.banner-paso');
        if (!spans || spans.length < 3) {
            return;
        }

        // Ocultar todos los pasos
        spans.forEach((span) => span.classList.add('oculta'));

        // Mostrar el paso actual
        const pasoSpan = spans[paso - 1];
        if (pasoSpan) {
            pasoSpan.classList.remove('oculta');
        }
    }

    #guardarYOcultarTutorial() {
        const almacenamiento = typeof window !== 'undefined' ? window.localStorage : this.#escena?.sys?.game?.localStorage;
        guardarTutorial(almacenamiento, true);
        this.#ocultarTutorial();
    }

    toggleTutorial() {
        const almacenamiento = typeof window !== 'undefined' ? window.localStorage : this.#escena?.sys?.game?.localStorage;
        const tutorialGuardado = leerTutorialGuardado(almacenamiento);

        if (tutorialGuardado && tutorialGuardado.completado) {
            // Tutorial ya completado, ocultar si está visible
            this.#ocultarTutorial();
            return;
        }

        if (this.#tutorialPaso >= 3) {
            // En proceso pero marcado como completado, reiniciar
            this.#saltarTutorial();
            return;
        }

        // Tutorial no completado, mostrar
        this.#mostrarTutorial();
    }

    #crearJugador2() {
        const base = this.#nivel.jugador;
        const x = Math.min(ANCHO_MUNDO - RADIO_TANQUE, Math.max(RADIO_TANQUE, base.x + 110));
        const y = base.y;

        const tanque = new Tanque({
            x,
            y,
            anguloCasco: 0,
            anguloTorreta: 0,
            radio: RADIO_TANQUE,
            limites: { ancho: ANCHO_MUNDO, alto: ALTO_MUNDO },
            arma: new Arma({ municionMaxima: MUNICION_JUGADOR }),
            vidaMaxima: 100,
            id: 'jugador2'
        });

        const contenedor = this.#escena.add.container(x, y).setDepth(11);
        const cuerpo = this.#escena.add.image(0, 0, 'tanqueCuerpo2');
        const canon = this.#escena.add
            .image(0, 0, 'tanqueCanon2')
            .setOrigin(0.5, 1);
        contenedor.add([cuerpo, canon]);
        contenedor.setScale(2);

        this.#jugador2 = {
            tanque,
            contenedor,
            cuerpo,
            canon,
            disparar: new Disparar({ tanque }),
            respawnRestante: 0
        };
    }

    #tanquesJugadores() {
        const tanques = [this.#tanque];
        if (this.#jugador2) {
            tanques.push(this.#jugador2.tanque);
        }
        return tanques.filter(Boolean);
    }

    #crearMuros() {
        for (const definicion of this.#nivel.muros) {
            if (!definicion) {
                continue;
            }

            const tipo = TIPOS_MURO[definicion.tipo] ?? TIPOS_MURO.madera;
            const x = Number.isFinite(definicion.x) ? definicion.x : 0;
            const y = Number.isFinite(definicion.y) ? definicion.y : 0;

            const muro = new Muro({
                x,
                y,
                radio: tipo.radio,
                tipo: definicion.tipo,
                vidaMaxima: tipo.vidaMaxima,
                destruible: tipo.destruible !== false
            });

            // Un prop puede sobrescribir textura y frame del tipo (por ejemplo,
            // cada celda de un edificio usa un frame distinto de la ciudad).
            const textura = typeof definicion.textura === 'string'
                ? definicion.textura
                : tipo.textura;
            const frame = Number.isInteger(definicion.frame)
                ? definicion.frame
                : undefined;

            const sprite = this.#escena.add
                .image(x, y, textura, frame)
                .setScale(tipo.escala)
                .setDepth(tipo.profundidad ?? 5);

            this.#muros.push({ entidad: muro, sprite });
        }
    }

    #crearEfectos() {
        this.#efectos = new EfectosImpacto(this.#escena);
    }

    #configurarCamara() {
        const camara = this.#escena.cameras.main;
        camara.setBounds(0, 0, ANCHO_MUNDO, ALTO_MUNDO);
        camara.setRoundPixels(true);

        if (this.#jugador2) {
            // Pantalla compartida: la cámara sigue el punto medio y se aleja
            // para que ambos tanques entren en cuadro.
            this.#puntoCamara = this.#escena.add.container(this.#tanque.x, this.#tanque.y);
            camara.setZoom(0.8);
            camara.startFollow(this.#puntoCamara, true, 0.12, 0.12);
            return;
        }

        camara.startFollow(this.#contenedor, true, 0.12, 0.12);
    }

    #iniciarOleada(definiciones) {
        // Reabastecimiento entre oleadas: la munición sigue siendo limitada
        // dentro de cada una.
        this.#tanque.arma.recargar(this.#tanque.arma.municionMaxima);

        if (this.#jugador2) {
            this.#jugador2.tanque.arma.recargar(this.#jugador2.tanque.arma.municionMaxima);
        }

        // Dificultad creciente: los enemigos de cada oleada salen más rápidos
        // y con más cadencia, además de ser más numerosos.
        const oleada = this.#modo?.obtenerEstadoHud(this.#contextoModo())?.oleada ?? 1;
        const factor = 1 + Math.max(0, oleada - 1) * ESCALA_DIFICULTAD_OLEADA;
        const planificadas = this.#escalarSpawns(definiciones, oleada);

        // Aparición escalonada: uno cada ~1 s para que la oleada no se sienta
        // como un embudo instantáneo.
        this.#colaEnemigos = planificadas.map((definicion) => ({
            definicion,
            factorDificultad: factor
        }));
        this.#tiempoAparicionEnemigo = 0;

        // El gestor de oleadas del modo cuenta los enemigos realmente creados.
        this.#modo?.ajustarEnemigosOleada?.(this.#colaEnemigos.length);

        if (oleada > this.#ultimaOleadaIniciada) {
            this.#ultimaOleadaIniciada = oleada;
            if (oleada > 1) {
                const evento = {
                    secuencia: (this.#eventoOleada?.secuencia ?? 0) + 1,
                    oleada
                };
                this.#eventoOleada = evento;
                this.#avisoOleadaPendiente = { ...evento };
            }
        }
    }

    /**
     * Decide cuántos enemigos tiene la oleada y completa los spawns.
     *
     * En supervivencia (individual o co-op) la cantidad escala por oleada y se
     * completa con el pool del nivel y variantes validadas. En duelo no se
     * escala: la IA es una sola.
     *
     * @param {Array<object>} definiciones
     * @param {number} oleada
     * @returns {Array<object>}
     */
    #escalarSpawns(definiciones, oleada = 1) {
        if (this.#modo?.id === 'duelo') {
            return Array.isArray(definiciones) ? [...definiciones] : [];
        }

        return completarSpawns(definiciones, {
            objetivo: objetivoEnemigosOleada(oleada, this.#cantidadJugadores),
            puntosSpawn: this.#nivel.puntosSpawn,
            crearVariante: (lista) => this.#crearVarianteSpawn(lista)
        });
    }

    /**
     * Genera un punto de aparición extra, lejos del spawn de los jugadores, sin
     * chocar con muros activos y separado de los spawns ya planificados.
     * @param {Array<{x: number, y: number}>} listaActual
     * @returns {{x: number, y: number, angulo: number}|null}
     */
    #crearVarianteSpawn(listaActual = []) {
        const margen = MARGEN_SPAWN_ENEMIGO;
        const radio = RADIO_ENEMIGO;
        const spawnsJugadores = [
            this.#nivel.jugador,
            this.#jugador2 ? { x: this.#jugador2.tanque.x, y: this.#jugador2.tanque.y } : null
        ].filter(Boolean);

        for (let intento = 0; intento < 40; intento += 1) {
            const x = Math.round(margen + Math.random() * Math.max(1, ANCHO_MUNDO - margen * 2));
            const y = Math.round(margen + Math.random() * Math.max(1, ALTO_MUNDO - margen * 2));
            const candidato = { x, y, radio };

            const cercaDeJugador = spawnsJugadores.some((spawn) =>
                Math.hypot(x - spawn.x, y - spawn.y) < DISTANCIA_MINIMA_SPAWN_JUGADOR
            );
            if (cercaDeJugador) {
                continue;
            }

            const chocaMuro = this.#muros.some((muro) =>
                muro.entidad.activo && colisionanCirculos(candidato, muro.entidad)
            );
            if (chocaMuro) {
                continue;
            }

            const cercaDeOtroSpawn = listaActual.some((punto) =>
                Math.hypot(x - punto.x, y - punto.y) < DISTANCIA_MINIMA_ENTRE_SPAWNS
            );
            if (cercaDeOtroSpawn) {
                continue;
            }

            const base = this.#nivel.jugador;
            return {
                x,
                y,
                angulo: anguloHacia(x, y, base.x, base.y) ?? 0
            };
        }

        return null;
    }

    /**
     * Suelta de a un enemigo pendiente por segundo.
     * @param {number} dt
     */
    #actualizarAparicionEnemigos(dt) {
        if (this.#colaEnemigos.length === 0) {
            return;
        }

        this.#tiempoAparicionEnemigo -= dt;
        while (this.#colaEnemigos.length > 0 && this.#tiempoAparicionEnemigo <= 0) {
            const { definicion, factorDificultad } = this.#colaEnemigos.shift();
            this.#crearEnemigo(definicion, { factorDificultad });
            this.#tiempoAparicionEnemigo += INTERVALO_APARICION_ENEMIGO;
        }
    }

    #crearEnemigo(definicion, { factorDificultad = 1 } = {}) {
        const x = Number.isFinite(definicion?.x) ? definicion.x : ANCHO_MUNDO / 2;
        const y = Number.isFinite(definicion?.y) ? definicion.y : ALTO_MUNDO / 2;
        const angulo = Number.isFinite(definicion?.angulo) ? definicion.angulo : 0;
        const factor = Number.isFinite(factorDificultad) && factorDificultad > 0
            ? factorDificultad
            : 1;

        const tanque = new Tanque({
            x,
            y,
            anguloCasco: angulo,
            anguloTorreta: angulo,
            radio: RADIO_ENEMIGO,
            limites: { ancho: ANCHO_MUNDO, alto: ALTO_MUNDO },
            velocidadMaxima: 150 * factor,
            giroCasco: 140,
            vidaMaxima: VIDA_ENEMIGO,
            id: 'enemigo',
            arma: new Arma({
                municionMaxima: 100,
                cadencia: 1.8 / factor,
                danio: 10,
                velocidadBala: 380
            })
        });

        const ia = new EnemigoIA({ tanque, origenPatrulla: { x, y } });
        const casoDisparo = new Disparar({ tanque });

        const contenedor = this.#escena.add.container(x, y).setDepth(9);
        const cuerpo = this.#escena.add.image(0, 0, 'enemigoCuerpo');
        const canon = this.#escena.add
            .image(0, 0, 'enemigoCanon')
            .setOrigin(0.5, 1);
        contenedor.add([cuerpo, canon]);
        contenedor.setScale(2);

        const barra = this.#escena.add.graphics().setDepth(13);

        this.#enemigos.push({
            ia,
            tanque,
            disparar: casoDisparo,
            contenedor,
            cuerpo,
            canon,
            barra
        });
    }

    // ------------------------------------------------------------------
    // Estado de la partida
    // ------------------------------------------------------------------

    /** @returns {'menu'|'jugando'|'pausa'|'intermedio'|'derrota'|'victoria'} */
    get estadoJuego() {
        return this.#estado;
    }

    /** Pausa la partida si está en curso. */
    pausar() {
        if (this.#estado !== 'jugando') {
            return false;
        }
        this.#estado = 'pausa';
        this.#avisoSinMunicionPendiente = false;
        this.#intentoDisparoSinMunicionAnterior = false;
        this.#recargaHudActiva = false;
        this.#recargarPendiente = false;
        return true;
    }

    /** Reanuda la partida pausada. */
    reanudar() {
        if (this.#estado !== 'pausa') {
            return false;
        }
        this.#estado = 'jugando';
        this.#intentoDisparoSinMunicionAnterior = false;
        return true;
    }

    /** Deja la partida en modo menú principal. */
    irAlMenu() {
        this.#estado = 'menu';
        this.#avisoSinMunicionPendiente = false;
        this.#intentoDisparoSinMunicionAnterior = false;
        this.#recargaHudActiva = false;
        this.#recargarPendiente = false;
    }

    /**
     * Aplica una mejora al tanque durante el intermedio entre oleadas.
     * @param {string} tipo
     * @returns {boolean} true si se aplicó
     */
    aplicarMejora(tipo) {
        if (this.#estado !== 'intermedio' || !this.#modo) {
            return false;
        }
        return this.#modo.aplicarMejora(tipo, this.#contextoModo());
    }

    /**
     * Arranca la oleada pendiente después de elegir una mejora.
     * @returns {boolean} true si arrancó una nueva oleada
     */
    continuarSiguienteOleada() {
        if (this.#estado !== 'intermedio' || !this.#modo) {
            return false;
        }

        const continuo = this.#modo.continuar(this.#contextoModo());
        if (continuo) {
            this.#estado = 'jugando';
        }
        return continuo;
    }

    /**
     * Opciones de mejora que la interfaz debe ofrecer.
     * @returns {Array<{tipo: string, nombre: string, descripcion: string, nivel: number, maximo: number}>}
     */
    obtenerOpcionesMejora() {
        return this.#modo ? this.#modo.obtenerOpcionesMejora() : [];
    }

    // ------------------------------------------------------------------
    // Ciclo de juego
    // ------------------------------------------------------------------

    /**
     * Avanza un frame de juego.
     * @param {number} dt segundos
     */
    actualizar(dt) {
        if (!this.#tanque || this.#estado !== 'jugando') {
            return;
        }

        this.#avisoSinMunicionPendiente = false;

        if (this.#rolRed === 'invitado') {
            this.#actualizarInvitado(dt);
            return;
        }

        // El oyente del sonido espacial es el jugador.
        this.#audio?.actualizarEscucha(this.#tanque.x, this.#tanque.y);

        // Recalculamos el mundo cada frame: si la cámara se desplaza, la torreta
        // sigue apuntando a la misma posición de pantalla del mouse/dedo.
        this.#aplicarApuntado();
        this.#aplicarApuntadoJoystick(dt);

        const entradas = this.#fusionarEntradas();
        this.#registrarIntentoDisparoSinMunicion(entradas);
        if (entradas.recargar) {
            this.solicitarRecargaManual();
        }
        this.#tanque.actualizar(dt, entradas);

        let entradas2 = null;
        if (this.#jugador2) {
            this.#apuntarJugador2();
            entradas2 = this.#fusionarEntradasJugador2();
            if (entradas2.recargar) {
                this.#jugador2.tanque.arma.iniciarRecargaManual();
            }
            this.#jugador2.tanque.actualizar(dt, entradas2);
        }

        this.#resolverColisionesTanque();
        this.#actualizarRespawnsJugadores(dt);
        this.#modo?.actualizar(dt, this.#contextoModo());
        this.#actualizarAparicionEnemigos(dt);
        this.#actualizarEnemigos(dt);
        this.#sincronizarVista();
        this.#procesarDisparo(entradas);
        if (entradas2) {
            this.#procesarDisparoJugador2(entradas2);
        }
        this.#actualizarBalas(dt);
        this.#actualizarPowerUps(dt);
        this.#efectos.actualizar(dt);
        this.#audio?.motor(this.#tanque.velocidad, this.#tanque.velocidadMaxima);
        this.#actualizarCamara2P();

        if (this.#rolRed === 'host') {
            this.#actualizarAnfitrion(dt);
        }

        this.#actualizarTutorial(dt);
    }

    #fusionarEntradasJugador2() {
        const fuente = this.#entradaRemota ?? this.#entradaJugador2;
        const teclado = fuente ? fuente.obtenerEstado() : estadoVacio();
        return { ...teclado };
    }

    /**
     * La torreta del jugador 2 no tiene mouse: apunta al enemigo más cercano
     * y, si no hay, acompaña la dirección del casco.
     */
    #apuntarJugador2() {
        const tanque = this.#jugador2.tanque;
        const objetivo = this.#enemigoMasCercano(tanque.x, tanque.y);

        if (objetivo) {
            tanque.apuntarA(objetivo.x, objetivo.y);
            return;
        }

        const radianes = (tanque.anguloCasco * Math.PI) / 180;
        tanque.apuntarA(
            tanque.x + Math.sin(radianes) * 100,
            tanque.y - Math.cos(radianes) * 100
        );
    }

    #enemigoMasCercano(x, y, rango = Infinity) {
        const candidatos = this.#enemigos.map((item) => item.tanque);
        return enemigoMasCercanoEnRango({ x, y }, candidatos, rango);
    }

    #actualizarCamara2P() {
        if (!this.#puntoCamara || !this.#jugador2) {
            return;
        }

        this.#puntoCamara.setPosition(
            (this.#tanque.x + this.#jugador2.tanque.x) / 2,
            (this.#tanque.y + this.#jugador2.tanque.y) / 2
        );
    }

    #actualizarRespawnsJugadores(dt) {
        if (this.#respawnJugador1 > 0) {
            this.#respawnJugador1 -= dt;
            if (this.#respawnJugador1 <= 0) {
                this.#respawnJugador1 = 0;
                this.#revivirJugador();
            }
        }

        if (this.#jugador2 && this.#jugador2.respawnRestante > 0) {
            this.#jugador2.respawnRestante -= dt;
            if (this.#jugador2.respawnRestante <= 0) {
                this.#jugador2.respawnRestante = 0;
                this.#revivirJugador2();
            }
        }
    }

    /**
     * Actualiza el objetivo de la torreta desde una posición de pantalla.
     * @param {number} xPantalla
     * @param {number} yPantalla
     */
    apuntarA(xPantalla, yPantalla) {
        // El invitado no manda sobre el tanque del host: su torreta es automática.
        if (
            !this.#tanque ||
            this.#rolRed === 'invitado' ||
            !Number.isFinite(xPantalla) ||
            !Number.isFinite(yPantalla)
        ) {
            return;
        }

        this.#posicionPuntero = { x: xPantalla, y: yPantalla };
        this.#aplicarApuntado();
    }

    #aplicarApuntado() {
        if (!this.#posicionPuntero) {
            return;
        }

        const punto = this.#escena.cameras.main.getWorldPoint(
            this.#posicionPuntero.x,
            this.#posicionPuntero.y
        );
        this.#tanque.apuntarA(punto.x, punto.y);
    }

    /**
     * Apuntado con el joystick derecho: la torreta sigue la dirección del
     * stick con respuesta amortiguada. Al superar el umbral de deflexión se
     * dispara en esa dirección (Twin-Stick).
     */
    #aplicarApuntadoJoystick(dt) {
        if (!this.#tanque || this.#rolRed === 'invitado') {
            this.#anguloApuntado = null;
            return;
        }

        const vector = this.#joystickApuntado?.obtenerVector();
        if (vector?.activo) {
            const direccion = anguloHacia(
                0,
                0,
                vector.direccionX ?? vector.x,
                vector.direccionY ?? vector.y
            );
            if (direccion !== null) {
                const base = this.#anguloApuntado ?? this.#tanque.anguloTorreta;
                this.#anguloApuntado = avanzarAnguloApuntado(
                    base,
                    direccion,
                    vector.magnitud ?? 0,
                    dt
                );
                const radianes = (this.#anguloApuntado * Math.PI) / 180;
                this.#posicionPuntero = null;
                this.#tanque.apuntarA(
                    this.#tanque.x + Math.sin(radianes) * 150,
                    this.#tanque.y - Math.cos(radianes) * 150
                );
            }
            return;
        }

        this.#anguloApuntado = null;
    }

    /**
     * Marca el instante en que el jugador intenta disparar sin munición para
     * que el HUD lo resalte brevemente. Solo avisa en la transición a ese
     * estado, no en cada frame mientras se mantiene presionado el disparo.
     * @param {{disparar?: boolean}|null|undefined} entradas
     */
    #registrarIntentoDisparoSinMunicion(entradas) {
        const intenta = Boolean(entradas?.disparar);
        const sinMunicion = Boolean(this.#tanque) &&
            !this.#tanque.estaDestruido &&
            this.#tanque.arma.municionActual <= 0;
        const intentoVacio = intenta && sinMunicion;

        if (intentoVacio && !this.#intentoDisparoSinMunicionAnterior) {
            this.#avisoSinMunicionPendiente = true;
        }

        if (intentoVacio) {
            // Aviso persistente: el HUD muestra RECARGANDO... hasta recargar.
            this.#recargaHudActiva = true;
        }

        this.#intentoDisparoSinMunicionAnterior = intentoVacio;
    }

    /**
     * Estado de recarga para el HUD: recarga manual en curso o aviso
     * persistente tras intentar disparar sin munición.
     * @returns {boolean}
     */
    #recargandoHud() {
        const arma = this.#tanque?.arma;
        if (!arma) {
            return false;
        }

        if (arma.municionActual > 0) {
            this.#recargaHudActiva = false;
        }

        return arma.recargando || (this.#recargaHudActiva && arma.municionActual <= 0);
    }

    /**
     * Pide la recarga manual rápida del jugador 1 (~1.8 s). En partidas
     * online el invitado deja una solicitud que se envía con la siguiente
     * entrada; el anfitrión la aplica sobre el tanque remoto.
     * @returns {boolean} true si la solicitud se registró o la recarga comenzó
     */
    solicitarRecargaManual() {
        if (this.#rolRed === 'invitado') {
            this.#recargarPendiente = true;
            return true;
        }

        if (!this.#tanque) {
            return false;
        }
        return this.#tanque.arma.iniciarRecargaManual();
    }

    #fusionarEntradas() {
        const teclado = this.#entradaTeclado
            ? this.#entradaTeclado.obtenerEstado()
            : estadoVacio();
        const tactil = this.#entradaTactil
            ? this.#entradaTactil.obtenerEstado()
            : estadoVacio();
        const movimiento = this.#joystickMovimiento
            ? movimientoDesdeVector(this.#joystickMovimiento.obtenerVector())
            : null;
        const apuntado = this.#joystickApuntado
            ? this.#joystickApuntado.obtenerVector()
            : null;

        const entrada = {
            adelante: teclado.adelante || tactil.adelante,
            atras: teclado.atras || tactil.atras,
            girarIzquierda: teclado.girarIzquierda || tactil.girarIzquierda,
            girarDerecha: teclado.girarDerecha || tactil.girarDerecha,
            disparar: teclado.disparar || tactil.disparar || Boolean(apuntado?.disparar),
            recargar: teclado.recargar || tactil.recargar
        };

        if (movimiento?.activo) {
            entrada.direccion = movimiento.direccion;
            entrada.intensidad = movimiento.intensidad;
        }

        return entrada;
    }

    #resolverColisionesTanque() {
        this.#resolverContraMuros(this.#tanque);

        if (!this.#jugador2) {
            return;
        }

        this.#resolverContraMuros(this.#jugador2.tanque);

        const correccion = resolverSolapamientoCirculos(this.#jugador2.tanque, this.#tanque);
        if (correccion) {
            this.#jugador2.tanque.reposicionar(correccion.x, correccion.y);
            this.#jugador2.tanque.detener();
        }
    }

    #resolverContraMuros(tanque) {
        for (const { entidad } of this.#muros) {
            if (!entidad.activo) {
                continue;
            }

            const correccion = resolverSolapamientoCirculos(tanque, entidad);
            if (!correccion) {
                continue;
            }

            tanque.reposicionar(correccion.x, correccion.y);
            tanque.detener();
        }
    }

    #actualizarEnemigos(dt) {
        const muros = this.#muros
            .filter((muro) => muro.entidad.activo)
            .map((muro) => muro.entidad);

        for (const item of this.#enemigos) {
            if (item.tanque.estaDestruido) {
                continue;
            }

            // Cada enemigo persigue al jugador más cercano.
            const objetivo = this.#jugadorMasCercano(item.tanque.x, item.tanque.y);
            const contexto = {
                jugador: { x: objetivo.x, y: objetivo.y },
                muros
            };

            const entrada = item.ia.actualizar(dt, contexto);

            if (!entrada) {
                continue;
            }

            const bala = item.disparar.ejecutar(entrada);
            if (bala) {
                this.#crearBala(bala, 'balaEnemigo');
                this.#audio?.disparoEnemigo(bala.x, bala.y);
            }
        }

        this.#resolverColisionesEnemigos();
        this.#sincronizarEnemigos();
    }

    #resolverColisionesEnemigos() {
        for (const item of this.#enemigos) {
            if (item.tanque.estaDestruido) {
                continue;
            }

            for (const muro of this.#muros) {
                if (!muro.entidad.activo) {
                    continue;
                }

                const correccion = resolverSolapamientoCirculos(item.tanque, muro.entidad);
                if (!correccion) {
                    continue;
                }

                item.tanque.reposicionar(correccion.x, correccion.y);
                item.tanque.detener();
            }

            // El enemigo se aparta del jugador, nunca al revés.
            const correccionJugador = resolverSolapamientoCirculos(item.tanque, this.#tanque);
            if (correccionJugador) {
                item.tanque.reposicionar(correccionJugador.x, correccionJugador.y);
                item.tanque.detener();
            }
        }

        // Separación entre enemigos para que no se apilen.
        for (let i = 0; i < this.#enemigos.length; i += 1) {
            if (this.#enemigos[i].tanque.estaDestruido) {
                continue;
            }

            for (let j = i + 1; j < this.#enemigos.length; j += 1) {
                const a = this.#enemigos[i].tanque;
                const b = this.#enemigos[j].tanque;

                if (b.estaDestruido) {
                    continue;
                }

                const correccion = resolverSolapamientoCirculos(a, b);
                if (!correccion) {
                    continue;
                }

                a.reposicionar(correccion.x, correccion.y);
                a.detener();
            }
        }
    }

    #sincronizarEnemigos() {
        for (const item of this.#enemigos) {
            const { tanque } = item;

            if (tanque.estaDestruido) {
                continue;
            }

            item.contenedor.setPosition(tanque.x, tanque.y);
            item.cuerpo.setAngle(tanque.anguloCasco);
            item.canon.setAngle(tanque.anguloTorreta);

            const porcentaje = tanque.porcentajeVida;
            item.barra.setPosition(tanque.x, tanque.y);
            item.barra.clear();
            item.barra.fillStyle(0x0b1220, 0.8);
            item.barra.fillRect(-20, -36, 40, 5);
            item.barra.fillStyle(porcentaje > 0.35 ? 0x5ad46a : 0xff6b4a, 1);
            item.barra.fillRect(-20, -36, 40 * porcentaje, 5);
        }
    }

    #jugadorMasCercano(x, y) {
        let mejor = this.#tanque;
        let mejorDistancia = Math.hypot(this.#tanque.x - x, this.#tanque.y - y);

        if (this.#jugador2) {
            const distancia = Math.hypot(
                this.#jugador2.tanque.x - x,
                this.#jugador2.tanque.y - y
            );

            if (distancia < mejorDistancia) {
                mejorDistancia = distancia;
                mejor = this.#jugador2.tanque;
            }
        }

        return mejor;
    }

    #sincronizarVista() {
        this.#contenedor.setPosition(this.#tanque.x, this.#tanque.y);

        // Los assets originales apuntan hacia arriba: 0° de dominio = 0° de Phaser.
        this.#cuerpo.setAngle(this.#tanque.anguloCasco);
        this.#canon.setAngle(this.#tanque.anguloTorreta);

        if (this.#jugador2) {
            const { tanque, contenedor, cuerpo, canon } = this.#jugador2;
            contenedor.setPosition(tanque.x, tanque.y);
            cuerpo.setAngle(tanque.anguloCasco);
            canon.setAngle(tanque.anguloTorreta);
        }
    }

    #procesarDisparo(entradas) {
        if (this.#tanque.estaDestruido) {
            return;
        }

        const balas = this.#disparar.ejecutarSalva(entradas);
        if (balas.length === 0) {
            return;
        }

        const principal = balas[0];
        // Destello en la boca del cañón: referencia visual inmediata del disparo.
        this.#efectos.crearDestelloDisparo(principal.x, principal.y, principal.angulo);
        this.#audio?.disparo(principal.x, principal.y);

        for (const bala of balas) {
            this.#crearBala(bala, 'balaJugador');
        }
    }

    #procesarDisparoJugador2(entradas) {
        if (!this.#jugador2 || this.#jugador2.tanque.estaDestruido) {
            return;
        }

        const balas = this.#jugador2.disparar.ejecutarSalva(entradas);
        for (const bala of balas) {
            this.#crearBala(bala, 'balaJugador2');
        }
    }

    #crearBala(bala, textura) {
        const sprite = this.#escena.add
            .image(bala.x, bala.y, textura)
            .setDepth(15)
            .setScale(1.5)
            .setRotation((bala.angulo * Math.PI) / 180);

        this.#balas.push({ entidad: bala, sprite });
    }

    #actualizarBalas(dt) {
        for (let i = this.#balas.length - 1; i >= 0; i -= 1) {
            const item = this.#balas[i];
            const bala = item.entidad;

            bala.actualizar(dt);

            if (bala.activa && bala.estaFueraDe(ANCHO_MUNDO, ALTO_MUNDO)) {
                bala.desactivar();
            }

            if (bala.activa) {
                const impacto = this.#buscarImpacto(bala);

                if (impacto?.tipo === 'muro') {
                    this.#impactarMuro(bala, impacto.objeto);
                } else if (impacto?.tipo === 'enemigo') {
                    this.#impactarEnemigo(bala, impacto.objeto);
                } else if (impacto?.tipo === 'jugador') {
                    this.#impactarJugador(
                        bala,
                        impacto.objeto.tanque,
                        impacto.objeto.esJugador2
                    );
                }
            }

            if (!bala.activa) {
                item.sprite.destroy();
                this.#balas.splice(i, 1);
                continue;
            }

            item.sprite.setPosition(bala.x, bala.y);
        }
    }

    #buscarImpacto(bala) {
        let mejor = null;
        let mejorDistancia = Infinity;

        for (const muro of this.#muros) {
            if (!muro.entidad.activo || !colisionanCirculos(bala, muro.entidad)) {
                continue;
            }

            const distancia = Math.hypot(
                bala.x - muro.entidad.x,
                bala.y - muro.entidad.y
            );

            if (distancia < mejorDistancia) {
                mejorDistancia = distancia;
                mejor = { tipo: 'muro', objeto: muro };
            }
        }

        if (bala.duenoId === 'enemigo') {
            for (const candidato of this.#candidatosJugadores()) {
                const tanque = candidato.tanque;
                if (!tanque || tanque.estaDestruido || !colisionanCirculos(bala, tanque)) {
                    continue;
                }

                const distancia = Math.hypot(bala.x - tanque.x, bala.y - tanque.y);
                if (distancia < mejorDistancia) {
                    mejorDistancia = distancia;
                    mejor = { tipo: 'jugador', objeto: candidato };
                }
            }
        } else {
            for (const enemigo of this.#enemigos) {
                if (enemigo.tanque.estaDestruido || !colisionanCirculos(bala, enemigo.tanque)) {
                    continue;
                }

                const distancia = Math.hypot(
                    bala.x - enemigo.tanque.x,
                    bala.y - enemigo.tanque.y
                );

                if (distancia < mejorDistancia) {
                    mejorDistancia = distancia;
                    mejor = { tipo: 'enemigo', objeto: enemigo };
                }
            }
        }

        return mejor;
    }

    #impactarMuro(bala, muro) {
        const destruido = muro.entidad.recibirDanio(bala.danio);
        bala.desactivar();

        this.#efectos.crearImpacto(bala.x, bala.y);
        this.#audio?.impacto(bala.x, bala.y);
        this.#efectos.sacudirCamara(0.003, 80);

        if (!destruido) {
            return;
        }

        this.#detonarCadena([muro], bala.duenoId);
    }

    /**
     * Procesa la destrucción de muros y sus explosiones en cadena.
     * Los barriles rojos dañan el área y pueden encadenar otros muros.
     * @param {Array<{entidad: object, sprite: object|null}>} murosIniciales
     * @param {string|null} duenoId dueño de la bala que inició la cadena
     */
    #detonarCadena(murosIniciales, duenoId = null) {
        const cola = [...murosIniciales];
        let pasos = 0;

        while (cola.length > 0 && pasos < 30) {
            const muro = cola.shift();
            pasos += 1;

            if (!muro || muro.detonado) {
                continue;
            }
            muro.detonado = true;

            const { entidad } = muro;
            const config = TIPOS_MURO[entidad.tipo]?.explosion ?? null;

            if (muro.sprite) {
                muro.sprite.destroy();
                muro.sprite = null;
            }

            if (!config) {
                this.#efectos.crearDestruccion(entidad.x, entidad.y);
                this.#audio?.explosion(entidad.x, entidad.y);
                this.#efectos.sacudirCamara(0.006, 140);
                continue;
            }

            if (config.efecto === 'humo') {
                this.#efectos.crearSecuenciaExplosion(entidad.x, entidad.y, 'humo');
                this.#audio?.explosion(entidad.x, entidad.y);
                this.#efectos.sacudirCamara(0.004, 100);
                continue;
            }

            this.#efectos.crearSecuenciaExplosion(entidad.x, entidad.y, 'fuego');
            this.#audio?.explosion(entidad.x, entidad.y);
            this.#efectos.sacudirCamara(0.009, 200);

            this.#aplicarExplosionEnArea(entidad, config, cola, duenoId);
        }
    }

    #aplicarExplosionEnArea(centro, config, cola, duenoId = null) {
        const danioEn = (x, y) => calcularDanioExplosion(
            Math.hypot(x - centro.x, y - centro.y),
            { radio: config.radio, danioMaximo: config.danioMaximo }
        );

        for (const candidato of this.#candidatosJugadores()) {
            const tanque = candidato.tanque;
            if (!tanque || tanque.estaDestruido) {
                continue;
            }

            const danio = danioEn(tanque.x, tanque.y);
            if (danio > 0 && tanque.recibirDanio(danio)) {
                this.#procesarMuerteJugador(tanque, candidato.esJugador2);
            }
        }

        // Sobre una copia: el arreglo cambia cuando muere un enemigo.
        for (const item of [...this.#enemigos]) {
            if (item.tanque.estaDestruido) {
                continue;
            }

            const danio = danioEn(item.tanque.x, item.tanque.y);
            if (danio <= 0 || !item.tanque.recibirDanio(danio)) {
                continue;
            }

            this.#efectos.crearDestruccion(item.tanque.x, item.tanque.y);
            this.#audio?.explosion(item.tanque.x, item.tanque.y);

            const accion = this.#modo
                ? this.#modo.alEliminarEnemigo(this.#contextoModo())
                : null;
            this.#procesarMuerteEnemigo(item, accion, duenoId);
        }

        for (const otro of this.#muros) {
            if (otro.detonado || !otro.entidad.activo) {
                continue;
            }

            const danio = danioEn(otro.entidad.x, otro.entidad.y);
            if (danio <= 0) {
                continue;
            }

            if (otro.entidad.recibirDanio(danio)) {
                cola.push(otro);
            }
        }
    }

    #impactarEnemigo(bala, item) {
        const destruido = item.tanque.recibirDanio(bala.danio);
        bala.desactivar();

        this.#efectos.crearImpacto(bala.x, bala.y);
        this.#audio?.impacto(bala.x, bala.y);
        this.#efectos.sacudirCamara(0.003, 80);

        if (!destruido) {
            return;
        }

        this.#efectos.crearDestruccion(item.tanque.x, item.tanque.y);
        this.#audio?.explosion(item.tanque.x, item.tanque.y);
        this.#efectos.sacudirCamara(0.006, 140);

        const accion = this.#modo
            ? this.#modo.alEliminarEnemigo(this.#contextoModo())
            : null;

        this.#procesarMuerteEnemigo(item, accion, bala.duenoId);
    }

    #procesarMuerteEnemigo(item, accion, duenoId = null) {
        if (accion?.tipo === 'respawn') {
            item.contenedor.setVisible(false);
            item.barra.setVisible(false);
            return;
        }

        // +4 balas al tanque que provocó la baja (el enemigo no recibe nada).
        recompensarBaja(duenoId, this.#tanquesJugadores());

        item.contenedor.destroy();
        item.barra.destroy();

        const indice = this.#enemigos.indexOf(item);
        if (indice >= 0) {
            this.#enemigos.splice(indice, 1);
        }

        if (accion?.tipo === 'intermedio') {
            this.#estado = 'intermedio';
        } else if (accion?.tipo === 'victoria') {
            this.#estado = 'victoria';
        }
    }

    #candidatosJugadores() {
        const candidatos = [{ tanque: this.#tanque, esJugador2: false }];

        if (this.#jugador2) {
            candidatos.push({ tanque: this.#jugador2.tanque, esJugador2: true });
        }

        return candidatos;
    }

    #impactarJugador(bala, tanque, esJugador2 = false) {
        const destruido = tanque.recibirDanio(bala.danio);
        bala.desactivar();

        this.#efectos.crearImpacto(bala.x, bala.y);
        this.#audio?.impacto(bala.x, bala.y);
        this.#efectos.sacudirCamara(0.005, 110);

        if (!destruido) {
            return;
        }

        this.#procesarMuerteJugador(tanque, esJugador2);
    }

    #procesarMuerteJugador(tanque = this.#tanque, esJugador2 = false) {
        const contenedor = esJugador2 && this.#jugador2
            ? this.#jugador2.contenedor
            : this.#contenedor;

        this.#efectos.crearDestruccion(tanque.x, tanque.y);
        this.#audio?.explosion(tanque.x, tanque.y);
        this.#audio?.detenerMotor();
        this.#efectos.sacudirCamara(0.01, 220);
        contenedor.setVisible(false);

        const accion = this.#modo
            ? this.#modo.alEliminarJugador(this.#contextoModo())
            : null;

        if (accion?.tipo === 'respawn') {
            if (esJugador2) {
                this.#jugador2.respawnRestante = DEMORA_RESPAWN_JUGADOR;
            } else {
                this.#respawnJugador1 = DEMORA_RESPAWN_JUGADOR;
            }
            return;
        }

        this.#estado = 'derrota';
    }

    #revivirJugador() {
        if (!this.#tanque || !this.#tanque.estaDestruido) {
            return;
        }

        const spawn = this.#nivel.jugador;
        this.#tanque.revivir(spawn.x, spawn.y);
        this.#tanque.activarEscudo(ESCUDO_RESPAWN);
        this.#contenedor.setVisible(true);
        this.#contenedor.setPosition(spawn.x, spawn.y);
    }

    #revivirJugador2() {
        if (!this.#jugador2 || !this.#jugador2.tanque.estaDestruido) {
            return;
        }

        const base = this.#nivel.jugador;
        const x = Math.min(ANCHO_MUNDO - RADIO_TANQUE, Math.max(RADIO_TANQUE, base.x + 110));
        const y = base.y;

        this.#jugador2.tanque.revivir(x, y);
        this.#jugador2.tanque.activarEscudo(ESCUDO_RESPAWN);
        this.#jugador2.contenedor.setVisible(true).setPosition(x, y);
    }

    #revivirEnemigo() {
        const item = this.#enemigos.find((enemigo) => enemigo.tanque.estaDestruido);
        if (!item) {
            return;
        }

        const spawn = this.#nivel.duelo.enemigo;
        item.tanque.revivir(spawn.x, spawn.y);
        item.tanque.activarEscudo(ESCUDO_RESPAWN);
        item.contenedor.setVisible(true).setPosition(spawn.x, spawn.y);
        item.barra.setVisible(true);
    }

    #crearPowerUp(tipo) {
        if (this.#powerUps.length >= MAX_POWER_UPS) {
            return null;
        }

        const posicion = this.#buscarPuntoPowerUp();
        if (!posicion) {
            return null;
        }

        return this.#crearPowerUpVisual({ tipo, x: posicion.x, y: posicion.y });
    }

    /**
     * Crea la entidad y su visual. No valida posición ni tope: eso lo decide
     * quien llama (aparición local o snapshot de red).
     * @param {{tipo: string, x: number, y: number}} datos
     * @returns {PowerUp}
     */
    #crearPowerUpVisual({ tipo, x, y }) {
        const entidad = new PowerUp({ tipo, x, y });
        const visual = POWER_UPS_VISUALES[entidad.tipo] ?? POWER_UPS_VISUALES.vida;

        const contenedor = this.#escena.add.container(entidad.x, entidad.y).setDepth(8);
        const circulo = this.#escena.add.graphics();
        circulo.fillStyle(visual.color, 0.9);
        circulo.fillCircle(0, 0, entidad.radio);
        circulo.lineStyle(2, 0xffffff, 0.85);
        circulo.strokeCircle(0, 0, entidad.radio);

        const simbolo = this.#escena.add
            .text(0, 0, visual.simbolo, {
                fontFamily: 'Segoe UI, sans-serif',
                fontSize: '18px',
                color: '#ffffff'
            })
            .setOrigin(0.5);

        contenedor.add([circulo, simbolo]);
        this.#powerUps.push({ entidad, contenedor });

        return entidad;
    }

    #buscarPuntoPowerUp() {
        const radio = 18;
        const margen = 40;

        for (let intento = 0; intento < 30; intento += 1) {
            const angulo = Math.random() * Math.PI * 2;
            const distancia = 180 + Math.random() * 320;
            const candidato = {
                x: Math.min(
                    ANCHO_MUNDO - margen,
                    Math.max(margen, this.#tanque.x + Math.cos(angulo) * distancia)
                ),
                y: Math.min(
                    ALTO_MUNDO - margen,
                    Math.max(margen, this.#tanque.y + Math.sin(angulo) * distancia)
                ),
                radio
            };

            if (this.#muros.some((muro) =>
                muro.entidad.activo && colisionanCirculos(candidato, muro.entidad)
            )) {
                continue;
            }
            if (colisionanCirculos(candidato, this.#tanque)) {
                continue;
            }
            if (
                this.#jugador2 &&
                !this.#jugador2.tanque.estaDestruido &&
                colisionanCirculos(candidato, this.#jugador2.tanque)
            ) {
                continue;
            }
            if (this.#enemigos.some((item) =>
                !item.tanque.estaDestruido && colisionanCirculos(candidato, item.tanque)
            )) {
                continue;
            }
            if (this.#powerUps.some((item) => colisionanCirculos(candidato, item.entidad))) {
                continue;
            }

            return { x: candidato.x, y: candidato.y };
        }

        return null;
    }

    #actualizarPowerUps() {
        for (let i = this.#powerUps.length - 1; i >= 0; i -= 1) {
            const item = this.#powerUps[i];

            if (!item.entidad.activo) {
                item.contenedor.destroy();
                this.#powerUps.splice(i, 1);
                continue;
            }

            const recolector = this.#tanqueQueRecoge(item.entidad);
            if (!recolector) {
                continue;
            }

            if (!item.entidad.aplicarA(recolector.tanque)) {
                continue;
            }

            if (
                !recolector.esJugador2 &&
                item.entidad.tipo === 'vida' &&
                typeof this.#modo?.reponerVida === 'function'
            ) {
                this.#modo.reponerVida();
            }

            this.#audio?.mejora();
            this.#efectos.crearImpacto(item.entidad.x, item.entidad.y, {
                cantidad: 8,
                escala: 0.4
            });
            item.contenedor.destroy();
            this.#powerUps.splice(i, 1);
        }
    }

    /**
     * Primer tanque de jugador vivo que toca el power-up.
     * @param {{x: number, y: number, radio: number}} entidad
     * @returns {{tanque: object, esJugador2: boolean}|null}
     */
    #tanqueQueRecoge(entidad) {
        for (const candidato of this.#candidatosJugadores()) {
            if (!candidato.tanque || candidato.tanque.estaDestruido) {
                continue;
            }
            if (colisionanCirculos(entidad, candidato.tanque)) {
                return candidato;
            }
        }

        return null;
    }

    // ------------------------------------------------------------------
    // Red P2P
    // ------------------------------------------------------------------

    #registrarRed() {
        if (!this.#rolRed) {
            return;
        }

        this.#manejadoresRed = {
            alConectar: () => {},
            alDesconectar: () => this.#alPerderConexion(),
            alRecibir: (mensaje) => this.#recibirMensaje(mensaje)
        };

        registrarAcciones(this.#manejadoresRed);
    }

    #recibirMensaje(mensaje) {
        if (!mensaje || typeof mensaje.tipo !== 'string') {
            return;
        }

        switch (mensaje.tipo) {
            case TIPOS_MENSAJE.ENTRADA:
                if (this.#rolRed === 'host') {
                    this.#entradaRemota?.actualizar(mensaje.entrada);
                }
                break;
            case TIPOS_MENSAJE.ESTADO:
                if (this.#rolRed === 'invitado') {
                    this.#aplicarSnapshot(mensaje.estado);
                }
                break;
            case TIPOS_MENSAJE.PING:
                obtenerSesion().canal?.enviar(crearMensaje(TIPOS_MENSAJE.PONG, { t: mensaje.t }));
                break;
            case TIPOS_MENSAJE.PONG:
                if (Number.isFinite(mensaje.t)) {
                    this.#latencia = Math.max(0, Date.now() - mensaje.t);
                }
                break;
            default:
                break;
        }
    }

    #alPerderConexion() {
        if (this.#estado === 'derrota' || this.#estado === 'victoria') {
            return;
        }

        this.#estado = 'desconectado';
        this.#audio?.detenerMotor();
    }

    #actualizarInvitado(dt) {
        const entradas = this.#fusionarEntradas();
        this.#registrarIntentoDisparoSinMunicion(entradas);

        this.#tiempoEnvioEntrada += dt;
        if (this.#tiempoEnvioEntrada >= INTERVALO_ENTRADA) {
            this.#tiempoEnvioEntrada = 0;
            this.#secuenciaEntrada += 1;
            obtenerSesion().canal?.enviar(crearMensaje(TIPOS_MENSAJE.ENTRADA, {
                secuencia: this.#secuenciaEntrada,
                entrada: {
                    ...entradas,
                    recargar: entradas.recargar || this.#recargarPendiente
                }
            }));
            this.#recargarPendiente = false;
        }

        this.#actualizarPing(dt);
        this.#actualizarCamara2P();
        this.#sincronizarVista();
    }

    #actualizarAnfitrion(dt) {
        this.#actualizarPing(dt);

        this.#tiempoEnvioEstado += dt;
        if (this.#tiempoEnvioEstado < INTERVALO_ESTADO) {
            return;
        }
        this.#tiempoEnvioEstado = 0;

        obtenerSesion().canal?.enviar(crearMensaje(TIPOS_MENSAJE.ESTADO, {
            estado: this.#crearSnapshot()
        }));
    }

    #actualizarPing(dt) {
        this.#tiempoPing += dt;
        if (this.#tiempoPing < INTERVALO_PING) {
            return;
        }
        this.#tiempoPing = 0;
        obtenerSesion().canal?.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: Date.now() }));
    }

    /**
     * Snapshot compacto del mundo para el invitado.
     * @returns {object}
     */
    #crearSnapshot() {
        const jugadores = this.#candidatosJugadores().map((candidato) => ({
            x: redondear(candidato.tanque.x),
            y: redondear(candidato.tanque.y),
            casco: redondear(candidato.tanque.anguloCasco),
            torreta: redondear(candidato.tanque.anguloTorreta),
            vida: redondear(candidato.tanque.vidaActual),
            municion: candidato.tanque.arma.municionActual,
            recargando: candidato.tanque.arma.recargando,
            recargaManual: redondear(candidato.tanque.arma.segundosRecargaManual, 2),
            visible: !candidato.tanque.estaDestruido
        }));

        const enemigos = this.#enemigos
            .filter((item) => !item.tanque.estaDestruido)
            .map((item) => ({
                x: redondear(item.tanque.x),
                y: redondear(item.tanque.y),
                casco: redondear(item.tanque.anguloCasco),
                torreta: redondear(item.tanque.anguloTorreta),
                vida: redondear(item.tanque.vidaActual),
                max: redondear(item.tanque.vidaMaxima)
            }));

        const balas = this.#balas.map((item) => ({
            x: redondear(item.entidad.x),
            y: redondear(item.entidad.y),
            angulo: redondear(item.entidad.angulo),
            enemiga: item.entidad.duenoId === 'enemigo'
        }));

        const powerUps = this.#powerUps.map((item) => ({
            tipo: item.entidad.tipo,
            x: redondear(item.entidad.x),
            y: redondear(item.entidad.y)
        }));

        const hudModo = this.#modo
            ? this.#modo.obtenerEstadoHud(this.#contextoModo())
            : {};

        const murosActivos = [];
        this.#muros.forEach((item, indice) => {
            if (item.entidad.activo) {
                murosActivos.push(indice);
            }
        });

        const snapshot = {
            t: Date.now(),
            jugadores,
            enemigos,
            balas,
            powerUps,
            murosActivos,
            hud: {
                oleada: hudModo.oleada ?? 0,
                total: hudModo.totalOleadas ?? 0,
                restantes: hudModo.enemigosRestantes ?? 0,
                puntuacion: this.#puntuacion,
                latencia: this.#latencia
            }
        };

        if (this.#eventoOleada) {
            snapshot.eventoOleada = { ...this.#eventoOleada };
        }

        return snapshot;
    }

    #aplicarSnapshot(estado) {
        if (!esSnapshotValido(estado)) {
            return;
        }

        const jugadores = this.#candidatosJugadores();
        // El snapshot del anfitrión ordena [host, invitado]. En el invitado el
        // tanque propio es el segundo, así que se invierte el mapeo para que
        // la cámara y el HUD sigan al jugador correcto.
        const orden = this.#rolRed === 'invitado' ? [jugadores[1], jugadores[0]] : jugadores;

        estado.jugadores.forEach((datos, indice) => {
            const candidato = orden[indice];
            if (!candidato) {
                return;
            }

            candidato.tanque.sincronizar(datos);
            if (Number.isFinite(datos.municion)) {
                candidato.tanque.arma.ajustarMunicion(datos.municion);
            }
            if (Number.isFinite(datos.recargaManual)) {
                candidato.tanque.arma.ajustarRecargaManual(datos.recargaManual);
            }

            const contenedor = candidato.esJugador2
                ? this.#jugador2?.contenedor
                : this.#contenedor;
            contenedor?.setVisible(Boolean(datos.visible));
        });

        while (this.#enemigos.length < estado.enemigos.length) {
            this.#crearEnemigo({ x: 0, y: 0 });
        }
        while (this.#enemigos.length > estado.enemigos.length) {
            const item = this.#enemigos.pop();
            item.contenedor.destroy();
            item.barra.destroy();
        }
        estado.enemigos.forEach((datos, indice) => {
            const item = this.#enemigos[indice];
            item.tanque.sincronizar(datos);
            item.contenedor.setVisible(true);
            item.barra.setVisible(true);
        });

        this.#sincronizarBalasRemotas(estado.balas);
        this.#sincronizarPowerUpsRemotos(estado.powerUps);
        this.#sincronizarMurosRemotos(estado.murosActivos);
        this.#sincronizarEnemigos();
        this.#sincronizarVista();
        this.#hudRemoto = estado.hud;

        const aviso = this.#detectorAvisoOleada.observar(estado.eventoOleada);
        if (aviso) {
            this.#avisoOleadaPendiente = aviso;
        }
    }

    /**
     * Espeja qué obstáculos siguen activos en el anfitrión para que el radar
     * del invitado coincida con el mapa real.
     * @param {number[]|undefined} murosActivos
     */
    #sincronizarMurosRemotos(murosActivos) {
        if (!Array.isArray(murosActivos)) {
            return;
        }

        const activos = new Set(
            murosActivos.filter((indice) => Number.isInteger(indice) && indice >= 0)
        );

        this.#muros.forEach((item, indice) => {
            const activo = activos.has(indice);
            item.entidad.sincronizarActivo(activo);
            item.sprite.setVisible(activo);
        });
    }

    /**
     * Espeja los power-ups del anfitrión sin recrear los visuales en cada
     * snapshot: solo se reconstruyen cuando cambia la lista.
     * @param {Array<{tipo: string, x: number, y: number}>} powerUps
     */
    #sincronizarPowerUpsRemotos(powerUps = []) {
        const lista = Array.isArray(powerUps)
            ? powerUps.filter((item) =>
                item &&
                Number.isFinite(item.x) &&
                Number.isFinite(item.y) &&
                typeof item.tipo === 'string'
            )
            : [];

        const firma = lista.map((item) => `${item.tipo}:${item.x}:${item.y}`).join('|');
        if (firma === this.#firmaPowerUpsRemotos) {
            return;
        }
        this.#firmaPowerUpsRemotos = firma;

        for (const item of this.#powerUps) {
            item.contenedor.destroy();
        }
        this.#powerUps = [];

        for (const item of lista) {
            this.#crearPowerUpVisual({ tipo: item.tipo, x: item.x, y: item.y });
        }
    }

    #sincronizarBalasRemotas(balas = []) {
        while (this.#balasRemotas.length < balas.length) {
            this.#balasRemotas.push(
                this.#escena.add.image(0, 0, 'balaJugador').setDepth(15).setScale(1.5)
            );
        }
        while (this.#balasRemotas.length > balas.length) {
            this.#balasRemotas.pop().destroy();
        }

        balas.forEach((bala, indice) => {
            this.#balasRemotas[indice]
                .setPosition(bala.x, bala.y)
                .setRotation((bala.angulo * Math.PI) / 180)
                .setTexture(bala.enemiga ? 'balaEnemigo' : 'balaJugador');
        });
    }

    // ------------------------------------------------------------------
    // Consultas
    // ------------------------------------------------------------------

    obtenerTanque() {
        return this.#tanque;
    }

    /**
     * Segundos restantes de las bonificaciones temporales del jugador 1.
     * @returns {{segundosVelocidad: number, segundosTriple: number, segundosEscudo: number}}
     */
    #bonificacionesHud() {
        const arma = this.#tanque?.arma ?? null;

        return {
            segundosVelocidad: this.#tanque
                ? Number(this.#tanque.segundosImpulsoVelocidad.toFixed(1))
                : 0,
            segundosTriple: arma ? Number(arma.segundosDisparoTriple.toFixed(1)) : 0,
            segundosEscudo: this.#tanque
                ? Number(this.#tanque.segundosEscudo.toFixed(1))
                : 0
        };
    }

    /**
     * Resumen para el HUD y las pantallas.
     * @returns {object}
     */
    obtenerResumen() {
        const remoto = this.#hudRemoto;
        const hudBase = remoto
            ? {
                oleada: remoto.oleada ?? 0,
                totalOleadas: remoto.total ?? 0,
                enemigosRestantes: remoto.restantes ?? 0
            }
            : (this.#modo ? this.#modo.obtenerEstadoHud(this.#contextoModo()) : {});
        // Las bonificaciones son del tanque local, así que se muestran en
        // todos los modos y pisan lo que venga del snapshot.
        const modoHud = { ...hudBase, ...this.#bonificacionesHud() };

        return {
            municionActual: this.#tanque ? this.#tanque.arma.municionActual : 0,
            municionMaxima: this.#tanque ? this.#tanque.arma.municionMaxima : 0,
            recargando: this.#recargandoHud(),
            vidaActual: this.#tanque ? this.#tanque.vidaActual : 0,
            vidaMaxima: this.#tanque ? this.#tanque.vidaMaxima : 0,
            blindaje: this.#tanque ? this.#tanque.blindaje : 0,
            hayJugador2: Boolean(this.#jugador2),
            vida2Actual: this.#jugador2 ? this.#jugador2.tanque.vidaActual : 0,
            vida2Maxima: this.#jugador2 ? this.#jugador2.tanque.vidaMaxima : 0,
            murosActivos: this.#muros.filter((muro) => muro.entidad.activo).length,
            murosTotales: this.#muros.length,
            balasActivas: this.#balas.length,
            estadoJuego: this.#estado,
            puntuacion: remoto && Number.isFinite(remoto.puntuacion)
                ? remoto.puntuacion
                : this.#puntuacion,
            latencia: this.#latencia,
            red: this.#rolRed,
            modo: this.#modo ? this.#modo.id : 'supervivencia',
            modoHud
        };
    }

    /**
     * Datos del mundo para el minimapa/radar.
     * @returns {{mundo: {ancho: number, alto: number}, muros: Array<object>, jugadores: Array<object>, enemigos: Array<object>, powerUps: Array<object>}}
     */
    obtenerDatosRadar() {
        const jugadores = this.#candidatosJugadores()
            .map((candidato, indice) => ({ candidato, esLocal: indice === 0 }))
            .filter(({ candidato }) => candidato.tanque && !candidato.tanque.estaDestruido)
            .map(({ candidato, esLocal }) => ({
                x: candidato.tanque.x,
                y: candidato.tanque.y,
                esLocal
            }));

        const muros = this.#muros
            .filter((item) => item.entidad.activo)
            .map((item) => ({
                x: item.entidad.x,
                y: item.entidad.y,
                radio: item.entidad.radio
            }));

        const enemigos = this.#enemigos
            .filter((item) => item.tanque && !item.tanque.estaDestruido)
            .map((item) => ({
                x: item.tanque.x,
                y: item.tanque.y
            }));

        const powerUps = this.#powerUps
            .filter((item) => item.entidad?.activo)
            .map((item) => ({
                x: item.entidad.x,
                y: item.entidad.y,
                tipo: item.entidad.tipo
            }));

        return {
            mundo: { ancho: ANCHO_MUNDO, alto: ALTO_MUNDO },
            muros,
            jugadores,
            enemigos,
            powerUps
        };
    }

    /**
     * Devuelve y limpia el próximo aviso de oleada nueva, si lo hay.
     * @returns {{secuencia: number, oleada: number}|null}
     */
    consumirAvisoOleada() {
        const aviso = this.#avisoOleadaPendiente;
        this.#avisoOleadaPendiente = null;
        return aviso ? { ...aviso } : null;
    }

    /**
     * Devuelve y limpia si en este frame hubo un intento de disparo sin
     * munición, para que el HUD muestre el aviso correspondiente.
     * @returns {boolean}
     */
    consumirAvisoSinMunicion() {
        const aviso = this.#avisoSinMunicionPendiente;
        this.#avisoSinMunicionPendiente = false;
        return aviso;
    }

    /**
     * Foto del estado de la partida para depuración. No modifica nada.
     * @returns {object}
     */
    obtenerEstadoDebug() {
        const resumen = this.obtenerResumen();

        return {
            modo: resumen.modo,
            modoHud: resumen.modoHud,
            cantidadJugadores: this.#cantidadJugadores,
            jugador2: this.#jugador2
                ? {
                    x: Number(this.#jugador2.tanque.x.toFixed(1)),
                    y: Number(this.#jugador2.tanque.y.toFixed(1)),
                    vida: this.#jugador2.tanque.vidaActual,
                    respawn: Number(this.#jugador2.respawnRestante.toFixed(2))
                }
                : null,
            municion: { actual: resumen.municionActual, maxima: resumen.municionMaxima },
            estadoJuego: this.#estado,
            puntuacion: this.#puntuacion,
            powerUpsActivos: this.#powerUps.length,
            vida: { actual: resumen.vidaActual, maxima: resumen.vidaMaxima, blindaje: resumen.blindaje },
            arma: {
                danio: this.#tanque ? this.#tanque.arma.danio : 0,
                cadencia: this.#tanque ? this.#tanque.arma.cadencia : 0
            },
            velocidadMaxima: this.#tanque ? this.#tanque.velocidadMaxima : 0,
            enemigos: this.#enemigos.map((item) => ({
                x: item.tanque.x,
                y: item.tanque.y,
                estado: item.ia.estadoActual,
                vida: item.tanque.vidaActual,
                vidaMaxima: item.tanque.vidaMaxima,
                objetivo: item.ia.objetivoMovimiento
            }))
        };
    }

    destruir() {
        this.#recargaHudActiva = false;
        this.#recargarPendiente = false;
        if (this.#bannerTutorialHTML && this.#bannerTutorialHTML.parentNode) {
            this.#bannerTutorialHTML.parentNode.removeChild(this.#bannerTutorialHTML);
            this.#bannerTutorialHTML = null;
        }
        if (this.#entradaTeclado) {
            this.#entradaTeclado.destruir();
        }
        if (this.#entradaTactil) {
            this.#entradaTactil.destruir();
        }
        if (this.#entradaJugador2) {
            this.#entradaJugador2.destruir();
        }
        this.#joystickMovimiento?.destruir();
        this.#joystickApuntado?.destruir();
        if (this.#jugador2) {
            this.#jugador2.contenedor.destroy();
            this.#jugador2 = null;
        }
        if (this.#efectos) {
            this.#efectos.limpiar();
        }
        if (this.#audio) {
            this.#audio.detenerMotor();
        }

        for (const bala of this.#balas) {
            bala.sprite.destroy();
        }
        this.#balas = [];

        for (const item of this.#powerUps) {
            item.contenedor.destroy();
        }
        this.#powerUps = [];

        for (const enemigo of this.#enemigos) {
            enemigo.contenedor.destroy();
            enemigo.barra.destroy();
        }
        this.#enemigos = [];
        this.#colaEnemigos = [];

        for (const sprite of this.#balasRemotas) {
            sprite.destroy();
        }
        this.#balasRemotas = [];

        limpiarAcciones(this.#manejadoresRed);
        this.#manejadoresRed = null;
    }
}

function estadoVacio() {
    return {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false,
        disparar: false,
        recargar: false
    };
}
