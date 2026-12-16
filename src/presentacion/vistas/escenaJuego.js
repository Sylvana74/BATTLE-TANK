import { ControladorPartida } from '../controladores/controladorPartida.js';
import { InterfazJuego } from './interfazJuego.js';
import { AudioJuego } from '../../infraestructura/adaptadores/audioJuego.js';
import { obtenerSalaOnline } from '../../infraestructura/red/salaSesion.js';
import { cerrarSesion } from '../../infraestructura/red/sesionRed.js';
import { TEXTURAS_TILES } from '../datos/texturas.js';
import {
    ANCHO_JUEGO,
    ALTO_JUEGO,
    ANCHO_MUNDO,
    ALTO_MUNDO,
    COLOR_FONDO,
    COLOR_TEXTO
} from '../../configuracionJuego.js';

const PASO_GRILLA = 64;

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
    #textoHud;
    #textoHudAnterior;
    #textoVida;
    #textoVidaAnterior;
    #barraVida;
    #porcentajeVidaAnterior;
    #ayuda;
    #anchoBarraVida;
    #alRedimensionar;
    #alApuntarPuntero;
    #controladorAtajos;
    #estadoUiAnterior;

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
        this.#textoHud = null;
        this.#textoHudAnterior = '';
        this.#textoVida = null;
        this.#textoVidaAnterior = '';
        this.#barraVida = null;
        this.#porcentajeVidaAnterior = -1;
        this.#ayuda = null;
        this.#anchoBarraVida = 220;
        this.#alRedimensionar = null;
        this.#alApuntarPuntero = null;
        this.#controladorAtajos = null;
        this.#estadoUiAnterior = null;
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
        const salaParam = parametros.get('sala');
        if (!tieneDatos && (salaParam === 'host' || salaParam === 'invitado')) {
            this.#salaAbierta = true;
            this.#modoSolicitado = salaParam === 'invitado' ? 'online-invitado' : 'online-host';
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
            this.#modoSolicitado
        );
        this.#controlador.iniciar();

        this.#crearHud();
        this.#configurarApuntado();
        this.#configurarInterfaz();
        this.#configurarAtajos();

        if (!this.#iniciarDirecto) {
            this.#controlador.irAlMenu();
        }

        if (this.#salaAbierta) {
            this.#abrirSala(this.#modoSolicitado);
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
                lineSpacing: 4
            })
            .setScrollFactor(0)
            .setDepth(100);

        const ayuda = this.#modoSolicitado === 'coop'
            ? 'J1: flechas + mouse + Espacio · J2: WASD + Enter · P o Escape para pausar'
            : 'Flechas/WASD para mover · Mouse o dedo para apuntar · Espacio para disparar · P o Escape para pausar';

        this.#ayuda = this.add
            .text(
                ANCHO_JUEGO / 2,
                ALTO_JUEGO - 16,
                ayuda,
                {
                    fontFamily: 'Segoe UI, sans-serif',
                    fontSize: '14px',
                    color: COLOR_TEXTO,
                    stroke: '#0b1220',
                    strokeThickness: 4
                }
            )
            .setOrigin(0.5, 1)
            .setScrollFactor(0)
            .setDepth(100);

        this.#ajustarDisposicion();
        this.#alRedimensionar = () => this.#ajustarDisposicion();
        this.scale.on('resize', this.#alRedimensionar);
    }

    /**
     * Reacomoda el HUD al tamaño real del canvas (pantalla completa, horizontal
     * o vertical). En pantallas angostas achica la barra de vida y oculta la
     * ayuda, que se superpondría con los controles táctiles.
     */
    #ajustarDisposicion() {
        const ancho = this.scale.width;
        const alto = this.scale.height;
        const anchoBarra = ancho < 520 ? 120 : 220;

        this.#anchoBarraVida = anchoBarra;

        if (this.#textoVida) {
            this.#textoVida.setPosition(16 + anchoBarra + 10, 18);
        }

        if (this.#textoHud) {
            this.#textoHud.setPosition(16, ancho < 640 ? 64 : 42);
            this.#textoHud.setFontSize(ancho < 520 ? 13 : 15);
        }

        if (this.#ayuda) {
            this.#ayuda.setPosition(ancho / 2, alto - 16);
            this.#ayuda.setVisible(ancho > 900 && !this.#esDispositivoTactil());
        }

        // Fuerza a redibujar la barra con el ancho nuevo.
        this.#porcentajeVidaAnterior = -1;
    }

    #configurarApuntado() {
        this.#alApuntarPuntero = (puntero) => {
            this.#controlador.apuntarA(puntero.x, puntero.y);
        };

        this.input.on('pointermove', this.#alApuntarPuntero);
        this.input.on('pointerdown', this.#alApuntarPuntero);
    }

    #configurarInterfaz() {
        this.#interfaz = new InterfazJuego({
            alElegirNivel: (id, modo) => this.#iniciarNivel(id, modo),
            alElegirModoOnline: (modo) => this.#abrirSala(modo),
            alCrearSala: () => this.#sala?.crearSala(),
            alUnirseSala: (codigo) => this.#sala?.unirse(codigo),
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
            return `Kills ${hud.killsJugador} - ${hud.killsEnemigo} · Puntos: ${resumen.puntuacion}`;
        }

        return `Oleada ${hud.oleada}/${hud.totalOleadas} · Puntos: ${resumen.puntuacion}`;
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
                this.#interfaz.mostrarFin('DESTRUIDO', this.#resumenFin());
                break;
            case 'victoria':
                this.#audio?.finDePartida();
                this.#interfaz.mostrarFin('¡VICTORIA!', this.#resumenFin());
                break;
            case 'desconectado':
                this.#audio?.finDePartida();
                this.#interfaz.mostrarFin('CONEXIÓN PERDIDA', 'Se cortó la conexión con el otro jugador.');
                this.#interfaz.mostrarReconectar(true);
                break;
            default:
                this.#interfaz.ocultarTodo();
                break;
        }
    }

    #actualizarHud() {
        const tanque = this.#controlador.obtenerTanque();
        if (!tanque || !this.#textoHud) {
            return;
        }

        const resumen = this.#controlador.obtenerResumen();
        const porcentaje = tanque.porcentajeVida;

        if (porcentaje !== this.#porcentajeVidaAnterior) {
            this.#dibujarBarraVida(porcentaje);
            this.#porcentajeVidaAnterior = porcentaje;
        }

        const textoVida = `${resumen.vidaActual.toFixed(0)}/${resumen.vidaMaxima.toFixed(0)}`;
        if (textoVida !== this.#textoVidaAnterior) {
            this.#textoVida.setText(textoVida);
            this.#textoVidaAnterior = textoVida;
        }

        const hud = resumen.modoHud ?? {};
        const bonificaciones = [
            hud.segundosVelocidad > 0 ? `⚡ ${hud.segundosVelocidad}s` : null,
            hud.segundosTriple > 0 ? `✦ ${hud.segundosTriple}s` : null,
            hud.segundosEscudo > 0 ? `⛨ ${hud.segundosEscudo}s` : null
        ].filter(Boolean).join(' · ');
        let texto;

        if (resumen.modo === 'duelo') {
            texto =
                `Fase 7 · ${this.#nivel?.nombre ?? 'Sin nivel'} · Duelo\n` +
                `Munición ${resumen.municionActual}/${resumen.municionMaxima}\n` +
                `Vos: ${hud.killsJugador}/${hud.killsParaGanar} kills · ${hud.vidasJugador} vidas · Nv ${hud.nivelJugador}\n` +
                `IA: ${hud.killsEnemigo}/${hud.killsParaGanar} kills · ${hud.vidasEnemigo} vidas · Nv ${hud.nivelEnemigo}` +
                (bonificaciones ? `\n${bonificaciones}` : '') +
                (hud.respawnJugador > 0 ? `\nReaparecés en ${hud.respawnJugador}s` : '');
        } else {
            texto =
                `Fase 7 · ${this.#nivel?.nombre ?? 'Sin nivel'}\n` +
                `Munición ${resumen.municionActual}/${resumen.municionMaxima} · Oleada ${hud.oleada}/${hud.totalOleadas}\n` +
                `Enemigos ${hud.enemigosRestantes} · Puntos ${resumen.puntuacion}`;

            if (resumen.hayJugador2 && !resumen.red) {
                texto += `\nP2: ${resumen.vida2Actual.toFixed(0)}/${resumen.vida2Maxima.toFixed(0)} · WASD + Enter`;
            }

            if (bonificaciones) {
                texto += `\n${bonificaciones}`;
            }
        }

        if (resumen.red) {
            const rol = resumen.red === 'host' ? 'Anfitrión' : 'Invitado';
            const ping = resumen.latencia > 0 ? ` · Ping ${Math.round(resumen.latencia)} ms` : '';
            texto += `\nOnline · ${rol}${ping}`;
        }

        if (texto === this.#textoHudAnterior) {
            return;
        }

        this.#textoHud.setText(texto);
        this.#textoHudAnterior = texto;
    }

    #dibujarBarraVida(porcentaje) {
        const proporcion = Math.max(0, Math.min(1, porcentaje));
        const color = proporcion > 0.5
            ? 0x5ad46a
            : proporcion > 0.25
                ? 0xffb347
                : 0xff5252;

        const ancho = this.#anchoBarraVida ?? 220;

        const grafico = this.#barraVida;
        grafico.clear();
        grafico.fillStyle(0x0b1220, 0.85);
        grafico.fillRect(16, 16, ancho, 16);
        grafico.lineStyle(2, 0x46c8ff, 0.6);
        grafico.strokeRect(16, 16, ancho, 16);
        grafico.fillStyle(color, 1);
        grafico.fillRect(18, 18, (ancho - 4) * proporcion, 12);
    }

    #limpiar() {
        this.#controladorAtajos?.abort();

        if (this.#alRedimensionar) {
            this.scale.off('resize', this.#alRedimensionar);
            this.#alRedimensionar = null;
        }

        if (this.input && this.#alApuntarPuntero) {
            this.input.off('pointermove', this.#alApuntarPuntero);
            this.input.off('pointerdown', this.#alApuntarPuntero);
        }

        this.#interfaz?.destruir();
        this.#controlador?.destruir();
        this.#audio?.destruir();
        this.#cerrarSala();
    }
}
