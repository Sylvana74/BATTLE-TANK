import { ControladorPartida } from '../controladores/controladorPartida.js';
import { InterfazJuego } from './interfazJuego.js';
import { AudioJuego } from '../../infraestructura/adaptadores/audioJuego.js';
import { obtenerSalaOnline } from '../../infraestructura/red/salaSesion.js';
import { esCodigoSalaValido, normalizarCodigoSala } from '../../infraestructura/red/codigoSala.js';
import { cerrarSesion } from '../../infraestructura/red/sesionRed.js';
import { TEXTURAS_TILES } from '../datos/texturas.js';
import { idiomaApp } from '../../i18n/idiomaNavegador.js';
import { construirTextosHud } from './hudPartida.js';
import { esDisposicionCompacta, tamanoMinimapa } from './disposicionHud.js';
import { crearModeloMinimapa, dibujarMinimapa } from './minimapa.js';
import {
    DURACION_AVISO_OLEADA_MS,
    formatearAvisoOleada
} from './avisoOleada.js';
import {
    ANCHO_JUEGO,
    ALTO_JUEGO,
    ANCHO_MUNDO,
    ALTO_MUNDO,
    COLOR_FONDO,
    COLOR_TEXTO,
    COLOR_ALERTA_SIN_MUNICION
} from '../../configuracionJuego.js';

const PASO_GRILLA = 64;
const INTERVALO_RADAR = 1 / 15;
const DURACION_ENTRADA_AVISO_MS = 220;
const DURACION_SALIDA_AVISO_MS = 420;
const DURACION_RESALTADO_SIN_MUNICION = 0.3;

/** @param {string|null|undefined} valor @returns {'supervivencia'|'duelo'|'coop'|'online-host'|'online-invitado'} */
function normalizarModo(valor) {
    if (valor === 'duelo' || valor === 'coop' || valor === 'online-host' || valor === 'online-invitado') {
        return valor;
    }
    return 'supervivencia';
}

/**
 * Escena principal del juego.
 *
 * Carga el nivel, dibuja el terreno y el HUD, y conecta la partida con las
 * pantallas HTML (menú, pausa, mejoras y fin). La escena puede reiniciarse sin
 * recargar la página: el menú vuelve a mostrarse con un `scene.restart`.
 */
export class EscenaJuego extends Phaser.Scene {
    #controlador;
    #interfaz;
    #audio;
    #nivel;
    #nivelSolicitado;
    #modoSolicitado;
    #iniciarDirecto;
    #sala;
    #salaAbierta;
    #rolSala;
    #codigoSalaInicial;
    #textoHud;
    #textoHudAnterior;
    #textoVida;
    #textoVidaAnterior;
    #barraVida;
    #porcentajeVidaAnterior;
    #ayuda;
    #anchoBarraVida;
    #insetsSeguros;
    #sondaSegura;
    #alRedimensionar;
    #alApuntarPuntero;
    #alPulsarPuntero;
    #alSoltarPuntero;
    #controladorAtajos;
    #estadoUiAnterior;
    #idioma;
    #bajaIdioma;
    #hudCompacto;
    #minimapaCanvas;
    #minimapaCtx;
    #minimapaTamano;
    #minimapaDpr;
    #acumuladorRadar;
    #textoAvisoOleada;
    #avisoOleadaActual;
    #tweenAvisoOleada;
    #temporizadorAvisoOleada;
    #destelloSinMunicionRestante;
    #destelloSinMunicionActivo;

    constructor() {
        super('EscenaJuego');
        this.#reiniciarCampos();
        this.#nivelSolicitado = null;
        this.#iniciarDirecto = false;
    }

    #reiniciarCampos() {
        this.#controlador = null;
        this.#interfaz = null;
        this.#audio = null;
        this.#nivel = null;
        this.#modoSolicitado = 'supervivencia';
        this.#sala = null;
        this.#salaAbierta = false;
        this.#rolSala = 'host';
        this.#codigoSalaInicial = null;
        this.#textoHud = null;
        this.#textoHudAnterior = '';
        this.#textoVida = null;
        this.#textoVidaAnterior = '';
        this.#barraVida = null;
        this.#porcentajeVidaAnterior = -1;
        this.#ayuda = null;
        this.#anchoBarraVida = 220;
        this.#insetsSeguros = { top: 0, right: 0, bottom: 0, left: 0 };
        this.#sondaSegura = null;
        this.#alRedimensionar = null;
        this.#alApuntarPuntero = null;
        this.#alPulsarPuntero = null;
        this.#alSoltarPuntero = null;
        this.#controladorAtajos = null;
        this.#estadoUiAnterior = null;
        this.#idioma = null;
        this.#bajaIdioma = null;
        this.#hudCompacto = false;
        this.#minimapaCanvas = null;
        this.#minimapaCtx = null;
        this.#minimapaTamano = 0;
        this.#minimapaDpr = 1;
        this.#acumuladorRadar = 0;
        this.#textoAvisoOleada = null;
        this.#avisoOleadaActual = null;
        this.#tweenAvisoOleada = null;
        this.#temporizadorAvisoOleada = null;
        this.#destelloSinMunicionRestante = 0;
        this.#destelloSinMunicionActivo = false;
        this.controladorPartida = null;
    }

    init(datos = {}) {
        const tieneDatos = Boolean(datos) &&
            (datos.nivelId !== undefined || datos.iniciar !== undefined);
        const parametros = new URLSearchParams(window.location.search);

        this.#reiniciarCampos();

        this.#nivelSolicitado = typeof datos.nivelId === 'string'
            ? datos.nivelId
            : (tieneDatos ? null : parametros.get('nivel'));
        this.#modoSolicitado = typeof datos.modo === 'string'
            ? normalizarModo(datos.modo)
            : (tieneDatos ? 'supervivencia' : normalizarModo(parametros.get('modo')));
        this.#iniciarDirecto = Boolean(datos.iniciar) ||
            (!tieneDatos && parametros.has('nivel'));
        this.#salaAbierta = Boolean(datos.salaAbierta);

        // Atajo de demostración: ?sala=host o ?sala=invitado abre la sala directo.
        // ?sala=CODIGO (6 letras) entra como invitado con el código cargado.
        const salaParam = parametros.get('sala');
        if (!tieneDatos && (salaParam === 'host' || salaParam === 'invitado')) {
            this.#salaAbierta = true;
            this.#modoSolicitado = salaParam === 'invitado' ? 'online-invitado' : 'online-host';
        } else if (!tieneDatos && salaParam) {
            const codigo = normalizarCodigoSala(salaParam);
            if (esCodigoSalaValido(codigo)) {
                this.#salaAbierta = true;
                this.#modoSolicitado = 'online-invitado';
                this.#codigoSalaInicial = codigo;
            }
        }

        this.#controladorAtajos = new AbortController();
    }

    preload() {
        // Todo el catálogo de tiles y props del escenario. La ciudad es una
        // spritesheet de 16x16, así que se carga aparte.
        for (const [clave, ruta] of Object.entries(TEXTURAS_TILES)) {
            if (clave === 'ciudad') {
                continue;
            }
            this.load.image(clave, ruta);
        }
        this.load.spritesheet('ciudad', TEXTURAS_TILES.ciudad, {
            frameWidth: 16,
            frameHeight: 16
        });

        this.load.image('tanqueCuerpo', 'assets/graficos/sprites/tankBody_blue.png');
        this.load.image('tanqueCanon', 'assets/graficos/sprites/tankBlue_barrel1.png');
        this.load.image('tanqueCuerpo2', 'assets/graficos/sprites/tankBody_green.png');
        this.load.image('tanqueCanon2', 'assets/graficos/sprites/tankGreen_barrel1.png');
        this.load.image('enemigoCuerpo', 'assets/graficos/sprites/tankBody_red.png');
        this.load.image('enemigoCanon', 'assets/graficos/sprites/tankRed_barrel1.png');
        this.load.image('enemigoCuerpoJefe', 'assets/graficos/sprites/tankBody_bigRed.png');
        this.load.image('enemigoCanonJefe', 'assets/graficos/sprites/tankRed_barrel1.png');

        this.load.image('balaJugador', 'assets/graficos/sprites/bulletBlue1_outline.png');
        this.load.image('balaJugador2', 'assets/graficos/sprites/bulletGreen1_outline.png');
        this.load.image('balaEnemigo', 'assets/graficos/sprites/bulletRed1_outline.png');
        this.load.image('destelloDisparo', 'assets/graficos/sprites/shotOrange.png');

        this.load.image('explosion1', 'assets/graficos/sprites/explosion1.png');
        this.load.image('explosion2', 'assets/graficos/sprites/explosion2.png');
        this.load.image('explosion3', 'assets/graficos/sprites/explosion3.png');
        this.load.image('explosion4', 'assets/graficos/sprites/explosion4.png');
        this.load.image('explosion5', 'assets/graficos/sprites/explosion5.png');
        this.load.image('explosionSmoke1', 'assets/graficos/sprites/explosionSmoke1.png');
        this.load.image('explosionSmoke2', 'assets/graficos/sprites/explosionSmoke2.png');
        this.load.image('explosionSmoke3', 'assets/graficos/sprites/explosionSmoke3.png');
        this.load.image('explosionSmoke4', 'assets/graficos/sprites/explosionSmoke4.png');
        this.load.image('explosionSmoke5', 'assets/graficos/sprites/explosionSmoke5.png');

        this.load.json('niveles', 'src/presentacion/datos/niveles.json');

        // Samples reales: música en bucle y efectos del juego.
        this.load.audio('musicaFondo', 'assets/audio/musica/banda-sonora.mp3');
        this.load.audio('disparo', 'assets/audio/sfx/disparo-canon.mp3');
        this.load.audio('explosion', 'assets/audio/sfx/explosion-tanque.mp3');
        this.load.audio('impacto', 'assets/audio/sfx/impacto-metal.mp3');
        this.load.audio('motor', 'assets/audio/sfx/motor-tanque.wav');
        this.load.audio('mejora', 'assets/audio/sfx/powerup-recolectar.wav');
        this.load.audio('gameOver', 'assets/audio/sfx/game-over.wav');
    }

    create() {
        const parametros = new URLSearchParams(window.location.search);
        this.#nivel = this.#elegirNivel(parametros);

        this.cameras.main.setBackgroundColor(COLOR_FONDO);

        this.#crearMapa(this.#nivel);
        this.#crearGrilla();
        this.#crearDecoraciones(this.#nivel);

        this.#audio = new AudioJuego(this);
        this.#audio.iniciarMusica();

        this.#controlador = new ControladorPartida(
            this,
            this.#nivel,
            this.#audio,
            this.#modoSolicitado,
            { redDiferida: this.#salaAbierta && !this.#iniciarDirecto }
        );
        this.#controlador.iniciar();

        this.#idioma = idiomaApp;
        this.#bajaIdioma = this.#idioma.suscribir(() => this.#actualizarIdioma());

        this.#crearHud();
        this.#configurarApuntado();
        this.#configurarInterfaz();
        this.#configurarAtajos();

        if (!this.#iniciarDirecto) {
            this.#controlador.irAlMenu();
        }

        if (this.#salaAbierta) {
            this.#abrirSala(this.#modoSolicitado);
            if (this.#codigoSalaInicial) {
                this.#sala?.unirseConCodigo(this.#codigoSalaInicial);
            }
        }

        // Solo con ?depurar=1: permite inspeccionar la partida desde la consola.
        if (parametros.has('depurar')) {
            this.controladorPartida = this.#controlador;
        }

        this.#sincronizarPantallas(true);

        if (this.#iniciarDirecto && this.#esDispositivoTactil()) {
            this.#interfaz.mostrarPistaApuntado();
        }

        this.events.once('shutdown', () => this.#limpiar());
    }

    #esDispositivoTactil() {
        return Boolean(
            window.matchMedia?.('(pointer: coarse), (max-width: 900px)').matches
        );
    }

    update(tiempo, delta) {
        if (!this.#controlador) {
            return;
        }

        const dt = Math.min(delta / 1000, 0.1);
        this.#controlador.actualizar(dt);
        this.#sala?.tick(dt);
        this.#actualizarAvisoOleada();
        this.#actualizarRadar(dt);
        this.#actualizarResaltadoSinMunicion(dt);
        this.#actualizarHud();
        this.#sincronizarPantallas();
    }

    #elegirNivel(parametros) {
        const datos = this.cache.json.get('niveles');
        const niveles = Array.isArray(datos?.niveles) ? datos.niveles : [];
        const solicitado = this.#nivelSolicitado ?? parametros.get('nivel');

        return niveles.find((nivel) => nivel?.id === solicitado) ?? niveles[0] ?? null;
    }

    #crearGrilla() {
        const grilla = this.add.graphics().setDepth(-9);
        grilla.lineStyle(1, 0x0b1220, 0.18);

        for (let x = 0; x <= ANCHO_MUNDO; x += PASO_GRILLA) {
            grilla.beginPath();
            grilla.moveTo(x, 0);
            grilla.lineTo(x, ALTO_MUNDO);
            grilla.strokePath();
        }

        for (let y = 0; y <= ALTO_MUNDO; y += PASO_GRILLA) {
            grilla.beginPath();
            grilla.moveTo(0, y);
            grilla.lineTo(ANCHO_MUNDO, y);
            grilla.strokePath();
        }

        grilla.lineStyle(4, 0x46c8ff, 0.45);
        grilla.strokeRect(0, 0, ANCHO_MUNDO, ALTO_MUNDO);
    }

    /**
     * Dibuja el terreno del nivel: un fondo base repetido y encima las zonas
     * de tiles definidas en niveles.json (caminos, variantes, parches).
     * @param {object|null} nivel
     */
    #crearMapa(nivel) {
        const mapa = nivel?.mapa ?? {};
        const sueloBase = typeof mapa.sueloBase === 'string'
            ? mapa.sueloBase
            : 'tileGrass1';
        const sueloBaseFrame = Number.isInteger(mapa.sueloBaseFrame)
            ? mapa.sueloBaseFrame
            : undefined;

        const fondo = this.add
            .tileSprite(0, 0, ANCHO_MUNDO, ALTO_MUNDO, sueloBase, sueloBaseFrame)
            .setOrigin(0, 0)
            .setDepth(-10);

        if (sueloBase === 'ciudad') {
            fondo.setTileScale(4, 4);
        }

        const tam = Number.isFinite(mapa.tileSize) && mapa.tileSize > 0
            ? mapa.tileSize
            : 64;
        const zonas = Array.isArray(mapa.zonas) ? mapa.zonas : [];

        for (const zona of zonas) {
            if (!zona || typeof zona.textura !== 'string' || !this.textures.exists(zona.textura)) {
                continue;
            }

            const columna = Number.isFinite(zona.columna) ? zona.columna : 0;
            const fila = Number.isFinite(zona.fila) ? zona.fila : 0;
            const ancho = Number.isFinite(zona.ancho) ? zona.ancho : 1;
            const alto = Number.isFinite(zona.alto) ? zona.alto : 1;
            const frame = Number.isInteger(zona.frame) ? zona.frame : undefined;
            const escala = Number.isFinite(zona.escala) && zona.escala > 0
                ? zona.escala
                : (zona.textura === 'ciudad' ? 4 : 1);

            // Zonas grandes: un solo tileSprite repetido en vez de cientos de
            // imágenes (importante para el rendimiento en Android).
            if (ancho * alto >= 16) {
                const capa = this.add
                    .tileSprite(
                        columna * tam,
                        fila * tam,
                        ancho * tam,
                        alto * tam,
                        zona.textura,
                        frame
                    )
                    .setOrigin(0, 0)
                    .setDepth(-10);

                if (escala !== 1) {
                    capa.setTileScale(escala, escala);
                }
                continue;
            }

            for (let f = 0; f < alto; f += 1) {
                for (let c = 0; c < ancho; c += 1) {
                    this.add
                        .image((columna + c) * tam, (fila + f) * tam, zona.textura, frame)
                        .setOrigin(0, 0)
                        .setScale(escala)
                        .setDepth(-10);
                }
            }
        }
    }

    /**
     * Dibuja props sin colisión (arbustos, derrames, vías, alambres).
     * @param {object|null} nivel
     */
    #crearDecoraciones(nivel) {
        const decoraciones = Array.isArray(nivel?.decoraciones)
            ? nivel.decoraciones
            : [];

        for (const decoracion of decoraciones) {
            if (!decoracion || !this.textures.exists(decoracion.textura)) {
                continue;
            }

            const imagen = this.add
                .image(
                    Number.isFinite(decoracion.x) ? decoracion.x : 0,
                    Number.isFinite(decoracion.y) ? decoracion.y : 0,
                    decoracion.textura,
                    Number.isInteger(decoracion.frame) ? decoracion.frame : undefined
                )
                .setScale(
                    Number.isFinite(decoracion.escala) && decoracion.escala > 0
                        ? decoracion.escala
                        : 1
                )
                .setDepth(Number.isFinite(decoracion.profundidad) ? decoracion.profundidad : 1);

            if (Number.isFinite(decoracion.angulo)) {
                imagen.setAngle(decoracion.angulo);
            }
        }
    }

    #leerInsetsSeguros() {
        if (!this.#sondaSegura) {
            this.#sondaSegura = document.createElement('div');
            this.#sondaSegura.setAttribute('aria-hidden', 'true');
            this.#sondaSegura.style.cssText = [
                'position: fixed',
                'inset: 0',
                'visibility: hidden',
                'pointer-events: none',
                'padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)'
            ].join(';');
            document.body.appendChild(this.#sondaSegura);
        }

        const estilos = window.getComputedStyle(this.#sondaSegura);
        const valor = (cadena) => {
            const numero = Number.parseFloat(cadena);
            return Number.isFinite(numero) ? numero : 0;
        };

        return {
            top: valor(estilos.paddingTop),
            right: valor(estilos.paddingRight),
            bottom: valor(estilos.paddingBottom),
            left: valor(estilos.paddingLeft)
        };
    }

    #crearHud() {
        this.#barraVida = this.add
            .graphics()
            .setScrollFactor(0)
            .setDepth(100);

        this.#textoVida = this.add
            .text(246, 18, '', {
                fontFamily: 'Segoe UI, sans-serif',
                fontSize: '15px',
                color: COLOR_TEXTO,
                stroke: '#0b1220',
                strokeThickness: 3
            })
            .setScrollFactor(0)
            .setDepth(100);

        this.#textoHud = this.add
            .text(16, 42, '', {
                fontFamily: 'Segoe UI, sans-serif',
                fontSize: '15px',
                color: COLOR_TEXTO,
                stroke: '#0b1220',
                strokeThickness: 4,
                lineSpacing: 4,
                wordWrap: { width: ANCHO_JUEGO - 32 }
            })
            .setScrollFactor(0)
            .setDepth(100);

        this.#ayuda = this.add
            .text(
                ANCHO_JUEGO / 2,
                ALTO_JUEGO - 16,
                this.#textoAyuda(),
                {
                    fontFamily: 'Segoe UI, sans-serif',
                    fontSize: '14px',
                    color: COLOR_TEXTO,
                    stroke: '#0b1220',
                    strokeThickness: 4,
                    align: 'center',
                    wordWrap: { width: ANCHO_JUEGO - 32 }
                }
            )
            .setOrigin(0.5, 1)
            .setScrollFactor(0)
            .setDepth(100);

        this.#minimapaCanvas = document.getElementById('minimapa');
        this.#minimapaCtx = this.#minimapaCanvas?.getContext?.('2d') ?? null;

        this.#ajustarDisposicion();
        this.#alRedimensionar = () => this.#ajustarDisposicion();
        this.scale.on('resize', this.#alRedimensionar);
    }

    #textoAyuda() {
        return this.#idioma.t(
            this.#modoSolicitado === 'coop' ? 'hud.ayuda.coop' : 'hud.ayuda.normal'
        );
    }

    #actualizarAyuda() {
        this.#ayuda?.setText(this.#textoAyuda());
    }

    #nombreNivel() {
        const id = typeof this.#nivel?.id === 'string' ? this.#nivel.id : '';
        if (!id) {
            return this.#idioma.t('hud.sinNivel');
        }
        return this.#idioma.t(`mapas.${id}`, null, this.#nivel?.nombre ?? id);
    }

    #actualizarIdioma() {
        if (!this.#controlador) {
            return;
        }

        this.#actualizarAyuda();
        this.#actualizarTextoAvisoOleada();
        this.#textoHudAnterior = '';
        this.#textoVidaAnterior = '';
        this.#actualizarHud();
    }

    /**
     * Reacomoda el HUD al tamaño real del canvas (pantalla completa, horizontal
     * o vertical). En móvil/apaisado usa el HUD compacto de dos líneas y oculta
     * la ayuda; en escritorio conserva la barra de vida y el formato original.
     */
    #ajustarDisposicion() {
        const ancho = this.scale.width;
        const alto = this.scale.height;
        const compacto = esDisposicionCompacta(ancho, alto);
        const anchoBarra = ancho < 360 ? 90 : ancho < 520 ? 120 : 220;
        const separacionVida = ancho < 360 ? 6 : 10;
        const vidaDebajoDeBarra = ancho < 440;

        this.#hudCompacto = compacto;
        this.#destelloSinMunicionRestante = 0;
        this.#destelloSinMunicionActivo = false;
        this.#textoVida?.setColor(COLOR_TEXTO);
        this.#textoHud?.setColor(COLOR_TEXTO);
        this.#anchoBarraVida = anchoBarra;
        this.#insetsSeguros = this.#leerInsetsSeguros();
        const anchoDisponible = Math.max(120, ancho - 32 - this.#insetsSeguros.left - this.#insetsSeguros.right);
        const x = 16 + this.#insetsSeguros.left;
        const y = 16 + this.#insetsSeguros.top;

        this.#barraVida?.setVisible(!compacto);
        if (compacto) {
            this.#barraVida?.clear();
        }

        if (this.#textoVida) {
            if (compacto) {
                this.#textoVida.setPosition(12 + this.#insetsSeguros.left, 10 + this.#insetsSeguros.top);
                this.#textoVida.setFontSize(ancho < 360 ? 12 : 13);
            } else {
                this.#textoVida.setPosition(
                    vidaDebajoDeBarra ? x : x + anchoBarra + separacionVida,
                    vidaDebajoDeBarra ? y + 22 : y + 2
                );
                this.#textoVida.setFontSize(ancho < 360 ? 13 : 15);
            }
        }

        if (this.#textoHud) {
            if (compacto) {
                const xCompacto = 12 + this.#insetsSeguros.left;
                const anchoCompacto = Math.max(
                    100,
                    ancho - xCompacto - 96 - this.#insetsSeguros.right
                );
                this.#textoHud.setPosition(xCompacto, 28 + this.#insetsSeguros.top);
                this.#textoHud.setFontSize(ancho < 360 ? 11 : 12);
                this.#textoHud.setLineSpacing?.(0);
                this.#textoHud.setWordWrapWidth?.(anchoCompacto);
            } else {
                this.#textoHud.setPosition(
                    x,
                    this.#insetsSeguros.top + (ancho < 640 ? 64 : 42)
                );
                this.#textoHud.setFontSize(ancho < 520 ? 13 : 15);
                this.#textoHud.setLineSpacing?.(4);
                this.#textoHud.setWordWrapWidth?.(anchoDisponible);
            }
        }

        if (this.#ayuda) {
            this.#ayuda.setPosition(ancho / 2, alto - 16 - this.#insetsSeguros.bottom);
            this.#ayuda.setWordWrapWidth?.(anchoDisponible);
            this.#ayuda.setVisible(!compacto && ancho > 900 && !this.#esDispositivoTactil());
        }

        // Fuerza a redibujar barra y textos con el formato nuevo.
        this.#porcentajeVidaAnterior = -1;
        this.#textoVidaAnterior = '';
        this.#textoHudAnterior = '';

        this.#ajustarMinimapa();
        this.#ajustarAvisoOleada();
    }

    #ajustarMinimapa() {
        const ancho = this.scale.width;
        const alto = this.scale.height;
        const tamano = tamanoMinimapa(ancho, alto);
        this.#minimapaTamano = tamano;
        this.#acumuladorRadar = 0;

        const canvas = this.#minimapaCanvas;
        if (!canvas || !this.#minimapaCtx) {
            return;
        }

        const dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
        const pixeles = Math.max(1, Math.round(tamano * dpr));
        this.#minimapaDpr = dpr;

        if (canvas.width !== pixeles) {
            canvas.width = pixeles;
        }
        if (canvas.height !== pixeles) {
            canvas.height = pixeles;
        }

        this.#dibujarRadar();
    }

    #actualizarRadar(dt) {
        this.#acumuladorRadar += dt;
        if (this.#acumuladorRadar < INTERVALO_RADAR) {
            return;
        }

        this.#acumuladorRadar %= INTERVALO_RADAR;
        this.#dibujarRadar();
    }

    #dibujarRadar() {
        const ctx = this.#minimapaCtx;
        const canvas = this.#minimapaCanvas;
        if (!ctx || !canvas || !this.#controlador) {
            return;
        }

        const tamano = this.#minimapaTamano ||
            tamanoMinimapa(this.scale.width, this.scale.height);
        const dpr = this.#minimapaDpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const modelo = crearModeloMinimapa(
            this.#controlador.obtenerDatosRadar(),
            tamano
        );
        dibujarMinimapa(ctx, modelo);
    }

    #configurarApuntado() {
        this.#alApuntarPuntero = (puntero) => {
            this.#controlador.apuntarA(puntero.x, puntero.y);
        };

        // El toque sobre el indicador de vida/munición pide la recarga manual
        // en lugar de mover la torreta.
        this.#alPulsarPuntero = (puntero) => {
            if (this.#tocarZonaHud(puntero)) {
                this.#controlador.solicitarRecargaManual?.();
                return;
            }
            this.#controlador.apuntarA(puntero.x, puntero.y);

            // En escritorio el clic izquierdo también dispara; en táctil el
            // disparo es del joystick derecho.
            if (this.#esPunteroDeMouse(puntero)) {
                this.#controlador.presionarDisparoPuntero?.();
            }
        };

        this.#alSoltarPuntero = () => {
            this.#controlador?.soltarDisparoPuntero?.();
        };

        this.input.on('pointermove', this.#alApuntarPuntero);
        this.input.on('pointerdown', this.#alPulsarPuntero);
        this.input.on('pointerup', this.#alSoltarPuntero);
        this.input.on('pointerupoutside', this.#alSoltarPuntero);
        window.addEventListener('blur', this.#alSoltarPuntero, {
            signal: this.#controladorAtajos.signal
        });
    }

    /**
     * Distingue el mouse del dedo/lápiz para no disparar con un toque suelto
     * en móvil. Si el navegador no informa el tipo, asume mouse salvo que el
     * puntero venga marcado como táctil.
     * @param {object} puntero
     * @returns {boolean}
     */
    #esPunteroDeMouse(puntero) {
        const tipo = puntero?.event?.pointerType ?? puntero?.pointerType;
        if (typeof tipo === 'string') {
            return tipo === 'mouse';
        }
        return puntero?.wasTouch !== true;
    }

    /**
     * true si el puntero cae sobre el indicador de vida/munición del HUD.
     * @param {{x: number, y: number}} puntero coordenadas de pantalla
     * @returns {boolean}
     */
    #tocarZonaHud(puntero) {
        const vida = this.#textoVida;
        if (!vida || !puntero) {
            return false;
        }

        const margen = 8;
        const bounds = vida.getBounds();
        const enVida =
            puntero.x >= bounds.x - margen &&
            puntero.x <= bounds.x + bounds.width + margen &&
            puntero.y >= bounds.y - margen &&
            puntero.y <= bounds.y + bounds.height + margen;

        if (enVida) {
            return true;
        }

        if (this.#hudCompacto || !this.#textoHud) {
            return false;
        }

        // En escritorio la munición vive en la segunda línea del HUD.
        const hud = this.#textoHud.getBounds();
        const lineas = Math.max(1, String(this.#textoHud.text ?? '').split('\n').length);
        const altoLinea = hud.height / lineas;
        const yLinea2 = hud.y + altoLinea;
        const ancho = Math.min(380, hud.width);

        return (
            puntero.x >= hud.x &&
            puntero.x <= hud.x + ancho &&
            puntero.y >= yLinea2 &&
            puntero.y <= yLinea2 + altoLinea
        );
    }

    #configurarInterfaz() {
        this.#interfaz = new InterfazJuego({
            alElegirNivel: (id, modo) => this.#iniciarNivel(id, modo),
            alElegirModoOnline: (modo) => this.#abrirSala(modo),
            alCrearSala: () => this.#sala?.crearSalaConCodigo(),
            alUnirseSala: (codigo) => this.#sala?.unirseConCodigo(codigo),
            alCrearSalaManual: () => this.#sala?.crearSala(),
            alUnirseSalaManual: (codigo) => this.#sala?.unirse(codigo),
            alConectarSala: (codigo) => this.#sala?.conectar(codigo),
            alIniciarPartidaOnline: () => this.#iniciarPartidaOnline(),
            alReconectarSala: () => this.#sala?.reconectar(),
            alCancelarSala: () => this.#cancelarSala(),
            alReconectar: () => this.#reconectarPartida(),
            alReanudar: () => {
                this.#controlador.reanudar();
                this.#sincronizarPantallas();
            },
            alVolverAlMenu: () => this.#volverAlMenu(),
            alReintentar: () => this.#iniciarNivel(this.#nivel?.id ?? 'bosque', this.#modoSolicitado),
            alElegirMejora: (tipo) => this.#elegirMejora(tipo),
            alContinuar: () => {
                this.#controlador.continuarSiguienteOleada();
                this.#sincronizarPantallas();
            },
            alPausar: () => {
                this.#controlador.pausar();
                this.#sincronizarPantallas();
            },
            alAlternarSonido: () => this.#alternarSonido(),
            alCambiarVolumen: (canal, valor) => this.#audio?.establecerVolumen(canal, valor)
        });

        this.#interfaz.actualizarAjustesAudio(this.#audio ? this.#audio.ajustes : {});
        this.#interfaz.seleccionarModo(this.#modoSolicitado);

        const datos = this.cache.json.get('niveles');
        const niveles = Array.isArray(datos?.niveles) ? datos.niveles : [];
        this.#interfaz.configurarMapas(niveles);
        this.#interfaz.configurarNivelesSala(niveles);
    }

    // ------------------------------------------------------------------
    // Sala online
    // ------------------------------------------------------------------

    /**
     * Abre la UI de sala y registra la vista/manejadores de esta escena.
     * @param {'online-host'|'online-invitado'|string} modo
     */
    #abrirSala(modo) {
        const rol = modo === 'online-invitado' ? 'invitado' : 'host';
        this.#rolSala = rol;
        this.#modoSolicitado = rol === 'invitado' ? 'online-invitado' : 'online-host';
        this.#salaAbierta = true;
        this.#sala = obtenerSalaOnline();

        // Si la sala conserva un rol distinto al pedido, se descarta la sesión
        // anterior para no mezclar un handshake de anfitrión con la UI de invitado.
        if (this.#sala.rol && this.#sala.rol !== rol) {
            this.#sala.reconectar();
        }

        this.#sala.registrarVista((vista) => {
            this.#interfaz?.mostrarSala({ ...vista, rol: vista.rol ?? this.#rolSala });
        });
        this.#sala.registrarPartida((nivelId) => {
            this.#iniciarNivel(nivelId ?? this.#nivel?.id ?? 'bosque-claro', 'online-invitado');
        });

        this.#interfaz?.mostrarSala({ ...this.#sala.vista, rol: this.#sala.vista.rol ?? rol });
    }

    #cerrarSala() {
        this.#sala?.quitarVista();
        this.#sala?.quitarPartida();
        this.#sala = null;
        this.#salaAbierta = false;
    }

    #iniciarPartidaOnline() {
        if (!this.#sala) {
            return;
        }

        const nivelId = this.#interfaz?.nivelSalaSeleccionado() || this.#nivel?.id || 'bosque-claro';
        if (this.#sala.iniciarPartida(nivelId)) {
            this.#iniciarNivel(nivelId, 'online-host');
        }
    }

    #cancelarSala() {
        this.#sala?.cerrar();
        this.#cerrarSala();
        this.scene.restart({ nivelId: this.#nivel?.id ?? 'bosque-claro', iniciar: false, modo: 'supervivencia' });
    }

    /**
     * Vuelve a la sala después de una desconexión en plena partida. El canal
     * está muerto, así que hay que rehacer el handshake manual.
     */
    #reconectarPartida() {
        const modo = this.#modoSolicitado.startsWith('online') ? this.#modoSolicitado : 'online-host';
        cerrarSesion();
        obtenerSalaOnline().reconectar();
        this.#salaAbierta = true;
        this.scene.restart({ nivelId: this.#nivel?.id ?? 'bosque-claro', iniciar: false, modo });
    }

    #alternarSonido() {
        if (!this.#audio) {
            return;
        }

        const silenciado = this.#audio.alternarSilencio();
        this.#interfaz?.actualizarSonido(silenciado);
    }

    #configurarAtajos() {
        document.addEventListener('keydown', (evento) => {
            if (evento.code === 'KeyM') {
                evento.preventDefault();
                this.#alternarSonido();
                return;
            }

            if (evento.code !== 'KeyP' && evento.code !== 'Escape') {
                return;
            }

            evento.preventDefault();

            const estado = this.#controlador.estadoJuego;
            if (estado === 'jugando') {
                this.#controlador.pausar();
            } else if (estado === 'pausa') {
                this.#controlador.reanudar();
            } else {
                return;
            }

            this.#sincronizarPantallas();
        }, { signal: this.#controladorAtajos.signal });
    }

    #iniciarNivel(id, modo = 'supervivencia') {
        this.scene.restart({ nivelId: id, iniciar: true, modo });
    }

    #volverAlMenu() {
        this.scene.restart({
            nivelId: this.#nivel?.id ?? 'bosque',
            iniciar: false,
            modo: this.#modoSolicitado
        });
    }

    #elegirMejora(tipo) {
        if (!this.#controlador.aplicarMejora(tipo)) {
            return;
        }

        this.#audio?.mejora();
        this.#controlador.continuarSiguienteOleada();
        this.#sincronizarPantallas();
    }

    #resumenFin() {
        const resumen = this.#controlador.obtenerResumen();
        const hud = resumen.modoHud;

        if (resumen.modo === 'duelo') {
            return {
                clave: 'fin.resumenes.duelo',
                params: {
                    jugador: hud.killsJugador,
                    enemigo: hud.killsEnemigo,
                    puntos: resumen.puntuacion
                }
            };
        }

        return {
            clave: 'fin.resumenes.oleada',
            params: {
                oleada: hud.oleada,
                total: hud.totalOleadas,
                puntos: resumen.puntuacion
            }
        };
    }

    #sincronizarPantallas(forzar = false) {
        if (!this.#controlador || !this.#interfaz) {
            return;
        }

        const estado = this.#controlador.estadoJuego;
        if (!forzar && estado === this.#estadoUiAnterior) {
            return;
        }
        this.#estadoUiAnterior = estado;

        if (estado !== 'jugando') {
            this.#audio?.detenerMotor();
        }

        switch (estado) {
            case 'menu':
                if (this.#salaAbierta && this.#sala) {
                    this.#interfaz.mostrarSala({
                        ...this.#sala.vista,
                        rol: this.#sala.vista.rol ?? this.#rolSala
                    });
                } else {
                    this.#interfaz.mostrarMenu();
                }
                break;
            case 'pausa':
                this.#interfaz.mostrarPausa();
                break;
            case 'intermedio':
                this.#interfaz.mostrarMejoras(this.#controlador.obtenerOpcionesMejora());
                break;
            case 'derrota':
                this.#audio?.finDePartida();
                this.#interfaz.mostrarFin('fin.titulos.derrota', this.#resumenFin());
                break;
            case 'victoria':
                this.#audio?.finDePartida();
                this.#interfaz.mostrarFin('fin.titulos.victoria', this.#resumenFin());
                break;
            case 'desconectado':
                this.#audio?.finDePartida();
                this.#interfaz.mostrarFin('fin.titulos.desconectado', {
                    clave: 'fin.resumenes.desconectado'
                });
                this.#interfaz.mostrarReconectar(true);
                break;
            default:
                this.#interfaz.ocultarTodo();
                break;
        }
    }

    #textoMunicionHud() {
        return this.#hudCompacto ? this.#textoVida : this.#textoHud;
    }

    #actualizarResaltadoSinMunicion(dt) {
        const intento = Boolean(this.#controlador?.consumirAvisoSinMunicion?.());
        const transcurrido = Number.isFinite(dt) && dt > 0 ? dt : 0;

        this.#destelloSinMunicionRestante = Math.max(
            0,
            this.#destelloSinMunicionRestante - transcurrido
        );
        if (intento) {
            this.#destelloSinMunicionRestante = DURACION_RESALTADO_SIN_MUNICION;
        }

        const activo = this.#destelloSinMunicionRestante > 0;
        if (activo === this.#destelloSinMunicionActivo) {
            return;
        }

        this.#destelloSinMunicionActivo = activo;
        const texto = this.#textoMunicionHud();
        if (!texto) {
            return;
        }
        texto.setColor(activo ? COLOR_ALERTA_SIN_MUNICION : COLOR_TEXTO);
    }

    #actualizarHud() {
        const tanque = this.#controlador.obtenerTanque();
        if (!tanque || !this.#textoHud || !this.#textoVida) {
            return;
        }

        const resumen = this.#controlador.obtenerResumen();
        const porcentaje = tanque.porcentajeVida;

        if (porcentaje !== this.#porcentajeVidaAnterior) {
            if (!this.#hudCompacto) {
                this.#dibujarBarraVida(porcentaje);
            }
            this.#porcentajeVidaAnterior = porcentaje;
        }

        const t = (clave, params = null) => this.#idioma.t(clave, params);
        const { textoVida, textoHud } = construirTextosHud({
            resumen,
            t,
            compacto: this.#hudCompacto,
            mapa: this.#nombreNivel()
        });

        if (textoVida !== this.#textoVidaAnterior) {
            this.#textoVida.setText(textoVida);
            this.#textoVidaAnterior = textoVida;
        }

        if (textoHud === this.#textoHudAnterior) {
            return;
        }

        this.#textoHud.setText(textoHud);
        this.#textoHudAnterior = textoHud;
    }

    #dibujarBarraVida(porcentaje) {
        const proporcion = Math.max(0, Math.min(1, porcentaje));
        const color = proporcion > 0.5
            ? 0x5ad46a
            : proporcion > 0.25
                ? 0xffb347
                : 0xff5252;

        const ancho = this.#anchoBarraVida ?? 220;
        const x = 16 + (this.#insetsSeguros?.left ?? 0);
        const y = 16 + (this.#insetsSeguros?.top ?? 0);

        const grafico = this.#barraVida;
        grafico.clear();
        grafico.fillStyle(0x0b1220, 0.85);
        grafico.fillRect(x, y, ancho, 16);
        grafico.lineStyle(2, 0x46c8ff, 0.6);
        grafico.strokeRect(x, y, ancho, 16);
        grafico.fillStyle(color, 1);
        grafico.fillRect(x + 2, y + 2, (ancho - 4) * proporcion, 12);
    }

    #actualizarAvisoOleada() {
        if (!this.#controlador || this.#controlador.estadoJuego !== 'jugando') {
            return;
        }

        const aviso = this.#controlador.consumirAvisoOleada?.();
        if (aviso) {
            this.#mostrarAvisoOleada(aviso);
        }
    }

    #tamanoFuenteAviso(ancho) {
        const compacto = this.#hudCompacto ??
            esDisposicionCompacta(this.scale.width, this.scale.height);
        if (compacto) {
            return Math.max(28, Math.min(40, Math.round(ancho * 0.075)));
        }
        return 48;
    }

    #formatearAviso(oleada) {
        const traductor = this.#idioma
            ? (clave, params) => this.#idioma.t(clave, params)
            : null;
        return formatearAvisoOleada(oleada, traductor);
    }

    #mostrarAvisoOleada(aviso) {
        if (!aviso || !Number.isInteger(aviso.oleada) || aviso.oleada <= 1) {
            return;
        }

        this.#limpiarAvisoOleada();
        this.#avisoOleadaActual = { ...aviso };

        const ancho = this.scale.width;
        const alto = this.scale.height;
        const texto = this.add
            .text(ancho / 2, Math.round(alto * 0.3), this.#formatearAviso(aviso.oleada), {
                fontFamily: 'Segoe UI, sans-serif',
                fontSize: `${this.#tamanoFuenteAviso(ancho)}px`,
                fontStyle: 'bold',
                color: '#eaf7ff',
                stroke: '#0b1220',
                strokeThickness: 6,
                align: 'center'
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(200)
            .setAlpha(0)
            .setScale(0.86);

        this.#textoAvisoOleada = texto;

        const duracionEntrada = Math.min(
            DURACION_ENTRADA_AVISO_MS,
            DURACION_AVISO_OLEADA_MS
        );
        const duracionSalida = Math.min(
            DURACION_SALIDA_AVISO_MS,
            Math.max(0, DURACION_AVISO_OLEADA_MS - duracionEntrada)
        );
        const espera = Math.max(
            0,
            DURACION_AVISO_OLEADA_MS - duracionEntrada - duracionSalida
        );

        this.#tweenAvisoOleada = this.tweens.add({
            targets: texto,
            alpha: 1,
            scale: 1,
            duration: duracionEntrada,
            ease: 'Cubic.Out',
            onComplete: () => {
                if (this.#textoAvisoOleada !== texto) {
                    return;
                }
                this.#temporizadorAvisoOleada = this.time.delayedCall(espera, () => {
                    if (this.#textoAvisoOleada !== texto) {
                        return;
                    }
                    this.#temporizadorAvisoOleada = null;
                    this.#tweenAvisoOleada = this.tweens.add({
                        targets: texto,
                        alpha: 0,
                        scale: 1.06,
                        duration: duracionSalida,
                        ease: 'Cubic.In',
                        onComplete: () => {
                            if (this.#textoAvisoOleada !== texto) {
                                return;
                            }
                            texto.destroy();
                            this.#textoAvisoOleada = null;
                            this.#avisoOleadaActual = null;
                            this.#tweenAvisoOleada = null;
                        }
                    });
                });
            }
        });
    }

    #actualizarTextoAvisoOleada() {
        if (!this.#avisoOleadaActual || !this.#textoAvisoOleada) {
            return;
        }
        this.#textoAvisoOleada.setText(
            this.#formatearAviso(this.#avisoOleadaActual.oleada)
        );
    }

    #ajustarAvisoOleada() {
        if (!this.#textoAvisoOleada) {
            return;
        }
        const ancho = this.scale.width;
        const alto = this.scale.height;
        this.#textoAvisoOleada.setPosition(ancho / 2, Math.round(alto * 0.3));
        this.#textoAvisoOleada.setFontSize(this.#tamanoFuenteAviso(ancho));
    }

    #limpiarAvisoOleada() {
        this.#temporizadorAvisoOleada?.remove(false);
        this.#temporizadorAvisoOleada = null;

        if (this.#tweenAvisoOleada) {
            this.#tweenAvisoOleada.stop();
            this.#tweenAvisoOleada = null;
        }

        const texto = this.#textoAvisoOleada;
        this.#textoAvisoOleada = null;
        this.#avisoOleadaActual = null;
        if (texto) {
            this.tweens.killTweensOf?.(texto);
            texto.destroy();
        }
    }

    #limpiar() {
        this.#limpiarAvisoOleada();
        this.#controladorAtajos?.abort();
        this.#bajaIdioma?.();
        this.#bajaIdioma = null;

        if (this.#alRedimensionar) {
            this.scale.off('resize', this.#alRedimensionar);
            this.#alRedimensionar = null;
        }

        if (this.input && this.#alApuntarPuntero) {
            this.input.off('pointermove', this.#alApuntarPuntero);
        }
        if (this.input && this.#alPulsarPuntero) {
            this.input.off('pointerdown', this.#alPulsarPuntero);
        }
        if (this.input && this.#alSoltarPuntero) {
            this.input.off('pointerup', this.#alSoltarPuntero);
            this.input.off('pointerupoutside', this.#alSoltarPuntero);
        }

        this.#interfaz?.destruir();
        this.#controlador?.destruir();
        this.#audio?.destruir();
        this.#cerrarSala();

        if (this.#sondaSegura) {
            this.#sondaSegura.remove();
            this.#sondaSegura = null;
        }
    }
}
