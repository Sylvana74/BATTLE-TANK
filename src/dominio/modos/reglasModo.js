export class ReglasModo {
    get id() {
        throw new Error('id debe ser implementado por cada modo');
    }

    get nombre() {
        throw new Error('nombre debe ser implementado por cada modo');
    }

    get estado() {
        return 'jugando';
    }

    iniciar() {
        return [];
    }

    actualizar() {
    }

    alEliminarEnemigo() {
        return null;
    }

    alEliminarJugador() {
        return null;
    }

    obtenerOpcionesMejora() {
        return [];
    }

    aplicarMejora() {
        return false;
    }

    continuar() {
        return false;
    }

    obtenerEstadoHud() {
        return {};
    }
}
