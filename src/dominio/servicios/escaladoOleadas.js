export const TOPE_ENEMIGOS_OLEADA = 16;

export const TOTAL_OLEADAS_SUPERVIVENCIA = 10;

export const ENEMIGOS_OLEADA_JEFE = 7;

const PERFILES = Object.freeze({
    1: Object.freeze({ base: 5, porOleada: 3, tope: 11 }),
    2: Object.freeze({ base: 8, porOleada: 4, tope: 16 })
});

export function objetivoEnemigosOleada(oleada = 1, cantidadJugadores = 1) {
    const numero = Math.max(1, Math.floor(Number.isFinite(oleada) ? oleada : 1));
    const perfil = cantidadJugadores >= 2 ? PERFILES[2] : PERFILES[1];
    return Math.min(perfil.tope, perfil.base + (numero - 1) * perfil.porOleada);
}

export function completarSpawns(definiciones = [], {
    objetivo = 0,
    puntosSpawn = [],
    crearVariante = null,
    maximo = TOPE_ENEMIGOS_OLEADA
} = {}) {
    const lista = (Array.isArray(definiciones) ? definiciones : [])
        .filter((punto) => punto && Number.isFinite(punto.x) && Number.isFinite(punto.y))
        .slice(0, maximo)
        .map((punto) => ({ ...punto }));

    const meta = Math.min(
        maximo,
        Math.max(lista.length, Number.isFinite(objetivo) ? Math.floor(objetivo) : 0)
    );
    const usados = new Set(lista.map(clavePunto));

    const agregar = (punto) => {
        if (!punto || !Number.isFinite(punto.x) || !Number.isFinite(punto.y)) {
            return false;
        }

        const clave = clavePunto(punto);
        if (usados.has(clave)) {
            return false;
        }

        usados.add(clave);
        lista.push({ ...punto });
        return true;
    };

    for (const punto of Array.isArray(puntosSpawn) ? puntosSpawn : []) {
        if (lista.length >= meta) {
            break;
        }
        agregar(punto);
    }

    let intentos = 0;
    const maximoIntentos = Math.max(1, meta) * 10;
    while (
        lista.length < meta &&
        typeof crearVariante === 'function' &&
        intentos < maximoIntentos
    ) {
        intentos += 1;
        agregar(crearVariante(lista));
    }

    return lista;
}

function clavePunto(punto) {
    return `${punto.x}:${punto.y}`;
}

export function extenderOleadas(oleadas = [], total = TOTAL_OLEADAS_SUPERVIVENCIA) {
    const lista = (Array.isArray(oleadas) ? oleadas : [])
        .filter((oleada) => oleada && Array.isArray(oleada.enemigos) && oleada.enemigos.length > 0)
        .map((oleada) => ({
            ...oleada,
            enemigos: oleada.enemigos.map((enemigo) => ({ ...enemigo }))
        }));

    if (lista.length === 0) {
        return [];
    }

    const meta = Number.isFinite(total) && total > 0
        ? Math.floor(total)
        : TOTAL_OLEADAS_SUPERVIVENCIA;

    return Array.from({ length: meta }, (_, indice) => {
        const base = lista[indice % lista.length];
        return {
            ...base,
            enemigos: base.enemigos.map((enemigo) => ({ ...enemigo }))
        };
    });
}
