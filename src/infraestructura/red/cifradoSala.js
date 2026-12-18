const SAL = new TextEncoder().encode('battle-tank-respaldo-v1');
const ITERACIONES = 60000;
const PREFIJO_TEMA = 'battle-tank-v1/';

function sutil() {
    const api = globalThis.crypto?.subtle;
    if (!api) {
        throw new Error('sin-cripto');
    }
    return api;
}

function aBase64(bytes) {
    let texto = '';
    for (const byte of bytes) {
        texto += String.fromCharCode(byte);
    }
    return btoa(texto);
}

function deBase64(texto) {
    const binario = atob(texto);
    return Uint8Array.from(binario, (letra) => letra.charCodeAt(0));
}

export async function temaDeSala(codigo) {
    const resumen = await sutil().digest('SHA-256', new TextEncoder().encode('tema:' + codigo));
    const hex = Array.from(new Uint8Array(resumen).slice(0, 12), (byte) => byte.toString(16).padStart(2, '0')).join('');
    return PREFIJO_TEMA + hex;
}

export async function claveDeSala(codigo) {
    const base = await sutil().importKey('raw', new TextEncoder().encode(codigo), 'PBKDF2', false, ['deriveKey']);
    return sutil().deriveKey(
        { name: 'PBKDF2', salt: SAL, iterations: ITERACIONES, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

export async function cifrar(clave, datos) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const texto = new TextEncoder().encode(JSON.stringify(datos));
    const cifrado = new Uint8Array(await sutil().encrypt({ name: 'AES-GCM', iv }, clave, texto));
    const unido = new Uint8Array(iv.length + cifrado.length);
    unido.set(iv);
    unido.set(cifrado, iv.length);
    return aBase64(unido);
}

export async function descifrar(clave, texto) {
    try {
        const bytes = deBase64(texto);
        const claro = await sutil().decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, clave, bytes.slice(12));
        const datos = JSON.parse(new TextDecoder().decode(claro));
        return datos && typeof datos === 'object' ? datos : null;
    } catch {
        return null;
    }
}
