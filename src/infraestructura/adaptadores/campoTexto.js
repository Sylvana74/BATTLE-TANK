const ETIQUETAS_DE_TEXTO = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function esCampoDeTexto(elemento) {
    if (!elemento || typeof elemento !== 'object') {
        return false;
    }
    return ETIQUETAS_DE_TEXTO.has(elemento.tagName) || elemento.isContentEditable === true;
}
