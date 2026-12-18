export function paginaOculta() {
    const documento = globalThis.document;
    if (!documento) {
        return false;
    }
    if (typeof documento.visibilityState === 'string') {
        return documento.visibilityState === 'hidden';
    }
    return documento.hidden === true;
}
