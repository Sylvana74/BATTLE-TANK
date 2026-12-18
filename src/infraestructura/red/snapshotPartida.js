import { redondear } from './protocoloRed.js';

function datosJugador(tanque) {
    return {
        x: redondear(tanque.x),
        y: redondear(tanque.y),
        casco: redondear(tanque.anguloCasco),
        torreta: redondear(tanque.anguloTorreta),
        vida: redondear(tanque.vidaActual),
        municion: tanque.arma.municionActual,
        recargando: tanque.arma.recargando,
        recargaManual: redondear(tanque.arma.segundosRecargaManual, 2),
        visible: !tanque.estaDestruido
    };
}

function datosEnemigo({ arquetipo, tanque }) {
    return {
        tipo: arquetipo,
        x: redondear(tanque.x),
        y: redondear(tanque.y),
        casco: redondear(tanque.anguloCasco),
        torreta: redondear(tanque.anguloTorreta),
        vida: redondear(tanque.vidaActual),
        max: redondear(tanque.vidaMaxima)
    };
}

export function crearSnapshotPartida({
    jugadores = [],
    enemigos = [],
    balas = [],
    powerUps = [],
    muros = [],
    hudModo = {},
    puntuacion = 0,
    latencia = 0,
    eventoOleada = null,
    secuenciaEntrada = 0,
    estadoPartida = 'jugando',
    ahora = Date.now()
}) {
    const murosActivos = [];
    muros.forEach((muro, indice) => {
        if (muro.activo) {
            murosActivos.push(indice);
        }
    });

    const snapshot = {
        t: ahora,
        secuenciaEntrada: Number.isInteger(secuenciaEntrada) && secuenciaEntrada >= 0
            ? secuenciaEntrada
            : 0,
        estadoPartida: typeof estadoPartida === 'string' && estadoPartida.length > 0
            ? estadoPartida
            : 'jugando',
        jugadores: jugadores.map(datosJugador),
        enemigos: enemigos.filter((item) => !item.tanque.estaDestruido).map(datosEnemigo),
        balas: balas.map((bala) => ({
            x: redondear(bala.x),
            y: redondear(bala.y),
            angulo: redondear(bala.angulo),
            v: redondear(bala.velocidad),
            enemiga: bala.duenoId === 'enemigo'
        })),
        powerUps: powerUps.map((powerUp) => ({
            tipo: powerUp.tipo,
            x: redondear(powerUp.x),
            y: redondear(powerUp.y)
        })),
        murosActivos,
        hud: {
            oleada: hudModo.oleada ?? 0,
            total: hudModo.totalOleadas ?? 0,
            restantes: hudModo.enemigosRestantes ?? 0,
            puntuacion,
            latencia
        }
    };

    if (eventoOleada) {
        snapshot.eventoOleada = { ...eventoOleada };
    }

    return snapshot;
}
