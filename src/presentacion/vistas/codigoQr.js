const MARGEN_MODULOS = 2;
const LADO_PIXELES = 176;

export function dibujarQr(lienzo, texto, generador = globalThis.qrcode) {
    if (!lienzo || typeof texto !== 'string' || !texto || typeof generador !== 'function') {
        return false;
    }

    let qr;
    try {
        qr = generador(0, 'M');
        qr.addData(texto);
        qr.make();
    } catch {
        return false;
    }

    const modulos = qr.getModuleCount();
    const total = modulos + MARGEN_MODULOS * 2;
    const tamano = Math.max(1, Math.floor(LADO_PIXELES / total));
    const lado = tamano * total;
    const contexto = lienzo.getContext('2d');
    if (!contexto) {
        return false;
    }

    lienzo.width = lado;
    lienzo.height = lado;
    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, lado, lado);
    contexto.fillStyle = '#000000';

    for (let fila = 0; fila < modulos; fila++) {
        for (let columna = 0; columna < modulos; columna++) {
            if (qr.isDark(fila, columna)) {
                contexto.fillRect(
                    (columna + MARGEN_MODULOS) * tamano,
                    (fila + MARGEN_MODULOS) * tamano,
                    tamano,
                    tamano
                );
            }
        }
    }

    return true;
}
