export const NIVELES_DIFICULTAD = Object.freeze(['facil', 'normal', 'dificil', 'diablo']);

export const DIFICULTAD_INICIAL = 'normal';

export const PERFILES_DIFICULTAD = Object.freeze({
    facil: Object.freeze({
        vidaJugador: 160,
        municionJugador: 70,
        balasPorBaja: 7,
        cantidadEnemigos: 0.6,
        vidaEnemigo: 0.65,
        danioEnemigo: 0.5,
        cadenciaEnemigo: 0.65,
        velocidadEnemigo: 0.85,
        alcanceEnemigo: 0.8,
        escalaOleada: 0.03,
        intervaloPowerUp: 6,
        vidasJugadorDuelo: 5,
        vidasEnemigoDuelo: 2
    }),
    normal: Object.freeze({
        vidaJugador: 120,
        municionJugador: 50,
        balasPorBaja: 5,
        cantidadEnemigos: 0.8,
        vidaEnemigo: 0.85,
        danioEnemigo: 0.75,
        cadenciaEnemigo: 0.85,
        velocidadEnemigo: 0.95,
        alcanceEnemigo: 0.9,
        escalaOleada: 0.06,
        intervaloPowerUp: 8,
        vidasJugadorDuelo: 4,
        vidasEnemigoDuelo: 3
    }),
    dificil: Object.freeze({
        vidaJugador: 100,
        municionJugador: 40,
        balasPorBaja: 4,
        cantidadEnemigos: 1,
        vidaEnemigo: 1,
        danioEnemigo: 1,
        cadenciaEnemigo: 1,
        velocidadEnemigo: 1,
        alcanceEnemigo: 1,
        escalaOleada: 0.08,
        intervaloPowerUp: 10,
        vidasJugadorDuelo: 3,
        vidasEnemigoDuelo: 3
    }),
    diablo: Object.freeze({
        vidaJugador: 80,
        municionJugador: 30,
        balasPorBaja: 3,
        cantidadEnemigos: 1.35,
        vidaEnemigo: 1.35,
        danioEnemigo: 1.4,
        cadenciaEnemigo: 1.3,
        velocidadEnemigo: 1.15,
        alcanceEnemigo: 1.25,
        escalaOleada: 0.12,
        intervaloPowerUp: 14,
        vidasJugadorDuelo: 2,
        vidasEnemigoDuelo: 4
    })
});

export function esDificultadValida(valor) {
    return typeof valor === 'string' && NIVELES_DIFICULTAD.includes(valor);
}

export function normalizarDificultad(valor) {
    return esDificultadValida(valor) ? valor : DIFICULTAD_INICIAL;
}

export function perfilDificultad(valor) {
    return PERFILES_DIFICULTAD[normalizarDificultad(valor)];
}

export function cantidadEnemigosConDificultad(objetivo, valor) {
    const base = Number.isFinite(objetivo) ? objetivo : 0;
    return Math.max(1, Math.round(base * perfilDificultad(valor).cantidadEnemigos));
}

export function ajustarIaEnemigo(ia, valor) {
    const { alcanceEnemigo } = perfilDificultad(valor);
    return {
        ...ia,
        radioDeteccion: ia.radioDeteccion * alcanceEnemigo,
        radioPerdida: ia.radioPerdida * alcanceEnemigo,
        alcanceDisparo: ia.alcanceDisparo * alcanceEnemigo
    };
}
