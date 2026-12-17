/**
 * Constantes de comportamiento de la IA enemiga.
 *
 * Centralizarlas evita números mágicos repartidos por los estados y hace que
 * el balance del juego se ajuste en un solo lugar.
 */

/** Distancia a la que el enemigo detecta al jugador y pasa a perseguirlo. */
export const RADIO_DETECCION = 420;

/** Distancia a la que abandona la persecución y vuelve a patrullar (histéresis). */
export const RADIO_PERDIDA = 620;

/** Porcentaje de vida a partir del cual entra en evasiva. */
export const UMBRAL_EVASIVA = 0.35;

/** Distancia que intenta mantener con el jugador mientras lo persigue. */
export const DISTANCIA_PREFERIDA = 220;

/** Tolerancia alrededor de la distancia preferida antes de avanzar o retroceder. */
export const MARGEN_DISTANCIA = 40;

/** Diferencia angular mínima antes de corregir el giro del casco. */
export const TOLERANCIA_GIRO = 12;

/** Alineación máxima para avanzar mientras se gira. */
export const ALINEACION_AVANCE = 60;

/** Distancia a un punto de patrulla para considerarlo alcanzado. */
export const UMBRAL_LLEGADA = 24;

/** Radio del recorrido de patrulla alrededor del punto de origen. */
export const RADIO_PATRULLA = 120;

/** Separación extra entre el enemigo y el muro detrás del cual se cubre. */
export const MARGEN_COBERTURA = 24;

/** Distancia a la que se aleja del jugador cuando no hay cobertura. */
export const DISTANCIA_HUIDA = 200;

/** Alcance máximo de disparo enemigo. */
export const ALCANCE_DISPARO = 520;

/** Diferencia angular máxima entre torreta y objetivo para disparar. */
export const TOLERANCIA_DISPARO = 8;

/** Separación al rodear un muro al flanquear. */
export const MARGEN_FLANQUEO = 36;

/** Desplazamiento lateral al esquivar fuego enemigo. */
export const DISTANCIA_EVASION = 140;
