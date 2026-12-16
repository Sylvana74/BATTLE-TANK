/**
 * Señalización manual para WebRTC.
 *
 * El host genera una oferta y el invitado una respuesta; ambos se intercambian
 * como texto codificado en base64 (copiar/pegar). Así el P2P funciona en la red
 * local sin depender de un servidor de señalización externo.
 */

const TIPOS_VALIDOS = new Set(['offer', 'answer']);

/**
 * Codifica una descripción RTCSessionDescription en un texto transportable.
 * @param {{type: string, sdp: string}} descripcion
 * @returns {string} código base64, o '' si la descripción no es válida
 */
export function codificarDescripcion(descripcion) {
    if (
        !descripcion ||
        typeof descripcion !== 'object' ||
        !TIPOS_VALIDOS.has(descripcion.type) ||
        typeof descripcion.sdp !== 'string' ||
        descripcion.sdp.length === 0
    ) {
        return '';
    }

    const texto = JSON.stringify({ type: descripcion.type, sdp: descripcion.sdp });
    return btoa(texto);
}

/**
 * Decodifica un código en una descripción utilizable por RTCPeerConnection.
 * @param {string} codigo
 * @returns {{type: string, sdp: string}|null} null si el código no es válido
 */
export function decodificarDescripcion(codigo) {
    if (typeof codigo !== 'string' || codigo.trim().length === 0) {
        return null;
    }

    try {
        const texto = atob(codigo.trim().replace(/\s+/g, ''));
        const datos = JSON.parse(texto);

        if (
            !datos ||
            !TIPOS_VALIDOS.has(datos.type) ||
            typeof datos.sdp !== 'string' ||
            datos.sdp.length === 0
        ) {
            return null;
        }

        return { type: datos.type, sdp: datos.sdp };
    } catch {
        return null;
    }
}

/**
 * Indica si un código decodifica como oferta o como respuesta.
 * @param {string} codigo
 * @returns {'offer'|'answer'|null}
 */
export function tipoDeCodigo(codigo) {
    const descripcion = decodificarDescripcion(codigo);
    return descripcion ? descripcion.type : null;
}
