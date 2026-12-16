import { EscenaJuego } from './presentacion/vistas/escenaJuego.js';
import { ANCHO_JUEGO, ALTO_JUEGO, COLOR_FONDO } from './configuracionJuego.js';

/**
 * RESIZE hace que el canvas ocupe todo el contenedor (la pantalla completa)
 * en cualquier relación de aspecto: horizontal o vertical, PC o móvil.
 * El HUD se reacomoda al redimensionar.
 */
const configuracionJuego = {
    type: Phaser.AUTO,
    parent: 'juego',
    width: ANCHO_JUEGO,
    height: ALTO_JUEGO,
    backgroundColor: COLOR_FONDO,
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.NO_CENTER
    },
    scene: [EscenaJuego]
};

function iniciarJuego() {
    try {
        const juego = new Phaser.Game(configuracionJuego);

        // Hook opcional para inspeccionar la partida desde la consola con ?depurar=1.
        if (new URLSearchParams(window.location.search).has('depurar')) {
            window.juegoBattleTank = juego;
        }

        console.info(`Battle Tank iniciado con Phaser ${Phaser.VERSION}`);
    } catch (error) {
        console.error('No se pudo iniciar Battle Tank:', error);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarJuego);
} else {
    iniciarJuego();
}
