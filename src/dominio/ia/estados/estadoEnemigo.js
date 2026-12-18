export class EstadoEnemigo {
    get nombre() {
        throw new Error('nombre debe ser implementado por cada estado');
    }

    entrar() {
    }

    salir() {
    }

    evaluarTransicion() {
        return null;
    }

    calcularEntrada() {
        throw new Error('calcularEntrada() debe ser implementado por cada estado');
    }
}
