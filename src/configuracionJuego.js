/**
 * Configuración compartida del juego.
 *
 * Separa el tamaño del viewport (lo que ve el jugador) del tamaño del mundo
 * (el mapa completo). La cámara sigue al tanque dentro de los límites del
 * mundo.
 *
 * Este módulo no depende de Phaser ni del DOM para que pueda importarse desde
 * las pruebas de Node sin necesidad de un navegador.
 */
export const ANCHO_JUEGO = 960;
export const ALTO_JUEGO = 600;
export const ANCHO_MUNDO = 1920;
export const ALTO_MUNDO = 1280;
export const COLOR_FONDO = '#0b1220';
export const COLOR_TEXTO = '#eaf4ff';
export const COLOR_ALERTA_SIN_MUNICION = '#ff7a45';
