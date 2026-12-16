import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    CLAVE_ALMACENAMIENTO,
    IDIOMA_POR_DEFECTO,
    IDIOMAS,
    crearServicioIdioma,
    esIdiomaValido,
    leerIdiomaGuardado,
    normalizarIdioma,
    traducir
} from '../src/i18n/idioma.js';
import { TEXTOS } from '../src/i18n/textos.js';
import { SalaSesion } from '../src/infraestructura/red/salaSesion.js';
import {
    MejorasTanque,
    TIPOS_MEJORA
} from '../src/dominio/servicios/mejorasTanque.js';
import { ReglasSupervivencia } from '../src/dominio/modos/reglasSupervivencia.js';

const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const NIVELES = JSON.parse(
    readFileSync(new URL('../src/presentacion/datos/niveles.json', import.meta.url), 'utf8')
).niveles;

function crearAlmacenamiento(inicial = null) {
    const datos = new Map(inicial ? [[CLAVE_ALMACENAMIENTO, inicial]] : []);
    return {
        datos,
        getItem(clave) {
            return datos.has(clave) ? datos.get(clave) : null;
        },
        setItem(clave, valor) {
            datos.set(clave, String(valor));
        }
    };
}

function decodificarHtml(texto) {
    return texto
        .replaceAll('&amp;', '&')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&#39;', "'");
}

test('los diccionarios español e inglés tienen exactamente las mismas claves', () => {
    const es = Object.keys(TEXTOS.es).sort();
    const en = Object.keys(TEXTOS.en).sort();

    assert.deepEqual(es, en);
    assert.ok(es.length > 0);

    for (const clave of es) {
        assert.equal(typeof TEXTOS.es[clave], 'string', `${clave} debe ser texto en es`);
        assert.equal(typeof TEXTOS.en[clave], 'string', `${clave} debe ser texto en en`);
        assert.ok(TEXTOS.es[clave].trim().length > 0, `${clave} está vacío en es`);
        assert.ok(TEXTOS.en[clave].trim().length > 0, `${clave} está vacío en en`);
    }
});

test('el idioma por defecto es inglés y los valores inválidos caen a inglés', () => {
    assert.equal(IDIOMA_POR_DEFECTO, 'en');
    assert.deepEqual(IDIOMAS, ['en', 'es']);
    assert.equal(normalizarIdioma(null), 'en');
    assert.equal(normalizarIdioma('fr'), 'en');
    assert.equal(normalizarIdioma(' ES '), 'es');
    assert.equal(normalizarIdioma('EN'), 'en');
    assert.equal(esIdiomaValido('es'), true);
    assert.equal(esIdiomaValido('en'), true);
    assert.equal(esIdiomaValido('fr'), false);
    assert.equal(esIdiomaValido(null), false);
    assert.equal(traducir('menu.subtitulo'), 'Choose mode and map');
    assert.equal(traducir('menu.subtitulo', 'es'), 'Elegí modo y mapa');
});

test('traducir interpola parámetros y respeta los respaldos', () => {
    assert.equal(
        traducir('mejoras.nivel', 'en', { nivel: 1, siguiente: 2, maximo: 5 }),
        'Level 1 → 2 of 5'
    );
    assert.equal(
        traducir('mejoras.nivel', 'es', { nivel: 1, siguiente: 2, maximo: 5 }),
        'Nivel 1 → 2 de 5'
    );
    assert.equal(traducir('mejoras.nivel', 'en', { nivel: 1 }), 'Level 1 → {siguiente} of {maximo}');
    assert.equal(traducir('hud.ayuda.normal', 'en', null, undefined, 'Respaldo'),
        TEXTOS.en['hud.ayuda.normal']);
    assert.equal(traducir('clave.inexistente'), 'clave.inexistente');
    assert.equal(traducir('clave.inexistente', 'es', null, TEXTOS, 'Respaldo'), 'Respaldo');
    assert.equal(traducir('', 'en'), '');

    const parciales = {
        en: { saludo: 'Hello {nombre}' },
        es: {}
    };
    assert.equal(traducir('saludo', 'es', { nombre: 'Ana' }, parciales), 'Hello Ana');
});

test('leerIdiomaGuardado tolera valores inválidos y almacenamiento bloqueado', () => {
    assert.equal(leerIdiomaGuardado(null), 'en');
    assert.equal(leerIdiomaGuardado(crearAlmacenamiento()), 'en');
    assert.equal(leerIdiomaGuardado(crearAlmacenamiento('es')), 'es');
    assert.equal(leerIdiomaGuardado(crearAlmacenamiento('EN')), 'en');
    assert.equal(leerIdiomaGuardado(crearAlmacenamiento('fr')), 'en');
    assert.equal(leerIdiomaGuardado({
        getItem() {
            throw new Error('bloqueado');
        }
    }), 'en');
});

test('el servicio arranca en inglés sin preferencia guardada y actualiza el documento', () => {
    const almacenamiento = crearAlmacenamiento();
    const documento = { documentElement: { lang: '' } };
    const servicio = crearServicioIdioma({ almacenamiento, documento });

    assert.equal(servicio.idioma, 'en');
    assert.equal(documento.documentElement.lang, 'en');
    assert.equal(servicio.t('pausa.titulo'), 'PAUSED');

    const servicioGuardado = crearServicioIdioma({
        almacenamiento: crearAlmacenamiento('es'),
        documento: { documentElement: { lang: '' } }
    });
    assert.equal(servicioGuardado.idioma, 'es');
    assert.equal(servicioGuardado.t('pausa.titulo'), 'PAUSA');
});

test('cambiarIdioma persiste, notifica una sola vez y permite desuscribirse', () => {
    const almacenamiento = crearAlmacenamiento();
    const documento = { documentElement: { lang: 'en' } };
    const servicio = crearServicioIdioma({ almacenamiento, documento });
    const avisos = [];
    const baja = servicio.suscribir((idioma, instancia) => {
        avisos.push([idioma, instancia === servicio]);
    });

    assert.equal(servicio.cambiarIdioma('es'), true);
    assert.equal(servicio.idioma, 'es');
    assert.equal(almacenamiento.getItem(CLAVE_ALMACENAMIENTO), 'es');
    assert.equal(documento.documentElement.lang, 'es');
    assert.deepEqual(avisos, [['es', true]]);

    assert.equal(servicio.cambiarIdioma('es'), false);
    assert.equal(servicio.cambiarIdioma('fr'), false);
    assert.equal(servicio.cambiarIdioma(null), false);
    assert.equal(servicio.idioma, 'es');
    assert.equal(avisos.length, 1);

    baja();
    assert.equal(servicio.cambiarIdioma('en'), true);
    assert.equal(avisos.length, 1);
    assert.equal(servicio.t('pausa.titulo'), 'PAUSED');
});

test('el servicio sigue funcionando si el almacenamiento está bloqueado', () => {
    const almacenamiento = {
        getItem() {
            throw new Error('sin lectura');
        },
        setItem() {
            throw new Error('sin escritura');
        }
    };
    const servicio = crearServicioIdioma({ almacenamiento });

    assert.equal(servicio.idioma, 'en');
    assert.equal(servicio.cambiarIdioma('es'), true);
    assert.equal(servicio.idioma, 'es');
});

test('index.html arranca en inglés, incluye el selector ES/EN y todas sus claves existen', () => {
    assert.match(HTML, /<html\s+lang="en">/);
    assert.match(HTML, /data-idioma="es"/);
    assert.match(HTML, /data-idioma="en"/);

    const atributos = [
        'data-i18n',
        'data-i18n-aria-label',
        'data-i18n-placeholder',
        'data-i18n-title'
    ];
    const clavesHtml = new Set();

    for (const atributo of atributos) {
        const regex = new RegExp(`${atributo}="([^"]+)"`, 'g');
        for (const coincidencia of HTML.matchAll(regex)) {
            clavesHtml.add(coincidencia[1]);
        }
    }

    assert.ok(clavesHtml.size > 40);

    for (const clave of clavesHtml) {
        assert.ok(Object.hasOwn(TEXTOS.es, clave), `Falta ${clave} en es`);
        assert.ok(Object.hasOwn(TEXTOS.en, clave), `Falta ${clave} en en`);
    }

    for (const coincidencia of HTML.matchAll(/data-i18n="([^"]+)">([^<]*)</g)) {
        const [, clave, texto] = coincidencia;
        assert.equal(
            decodificarHtml(texto),
            TEXTOS.en[clave],
            `El HTML inicial de ${clave} debe estar en inglés`
        );
    }
});

test('todos los niveles tienen nombre traducido y no duplican textos en el JSON', () => {
    assert.ok(NIVELES.length >= 5);

    for (const nivel of NIVELES) {
        assert.equal(Object.hasOwn(nivel, 'nombre'), false, `${nivel.id} no debe tener nombre visible`);
        assert.ok(TEXTOS.es[`mapas.${nivel.id}`], `Falta mapas.${nivel.id} en es`);
        assert.ok(TEXTOS.en[`mapas.${nivel.id}`], `Falta mapas.${nivel.id} en en`);
    }
});

test('las mejoras del dominio son semánticas y sus textos viven en i18n', () => {
    for (const [tipo, definicion] of Object.entries(TIPOS_MEJORA)) {
        assert.equal(Object.hasOwn(definicion, 'nombre'), false);
        assert.equal(Object.hasOwn(definicion, 'descripcion'), false);
        assert.equal(definicion.maximo, 5);
        for (const idioma of IDIOMAS) {
            assert.ok(TEXTOS[idioma][`mejoras.${tipo}.nombre`]);
            assert.ok(TEXTOS[idioma][`mejoras.${tipo}.descripcion`]);
        }
    }

    const opciones = new ReglasSupervivencia([]).obtenerOpcionesMejora();
    assert.equal(opciones.length, Object.keys(TIPOS_MEJORA).length);
    for (const opcion of opciones) {
        assert.deepEqual(Object.keys(opcion).sort(), ['maximo', 'nivel', 'tipo']);
        assert.equal(opcion.nivel, 0);
        assert.equal(opcion.maximo, 5);
    }

    const mejoras = new MejorasTanque();
    assert.deepEqual(mejoras.niveles, { velocidad: 0, danio: 0, cadencia: 0, blindaje: 0 });
});

test('SalaSesion expone mensajes semánticos traducibles sin romper el texto en español', async () => {
    const sala = new SalaSesion();
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.inicial');
    assert.match(sala.vista.mensaje, /Elegí un rol/);

    assert.equal(await sala.unirse('basura'), false);
    assert.equal(sala.vista.mensajeClave, 'sala.mensajes.ofertaInvalida');
    assert.match(sala.vista.mensaje, /oferta válida/);

    const salaEnIngles = new SalaSesion({
        traductor: (clave, params) => traducir(clave, 'en', params)
    });
    assert.match(salaEnIngles.vista.mensaje, /Choose a role/);

    assert.equal(await salaEnIngles.unirse('basura'), false);
    assert.equal(salaEnIngles.vista.mensajeClave, 'sala.mensajes.ofertaInvalida');
    assert.match(salaEnIngles.vista.mensaje, /valid offer/);
});

test('todos los mensajes semánticos de SalaSesion existen en ambos idiomas', () => {
    const codigo = readFileSync(
        new URL('../src/infraestructura/red/salaSesion.js', import.meta.url),
        'utf8'
    );
    const claves = new Set(
        Array.from(codigo.matchAll(/['"](sala\.mensajes\.[a-zA-Z0-9]+)['"]/g), (m) => m[1])
    );

    assert.ok(claves.size >= 15);
    for (const clave of claves) {
        assert.ok(Object.hasOwn(TEXTOS.es, clave), `Falta ${clave} en es`);
        assert.ok(Object.hasOwn(TEXTOS.en, clave), `Falta ${clave} en en`);
    }
});
