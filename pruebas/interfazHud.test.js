import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const CSS = readFileSync(new URL('../css/global.css', import.meta.url), 'utf8');
const INTERFAZ = readFileSync(
    new URL('../src/presentacion/vistas/interfazJuego.js', import.meta.url),
    'utf8'
);
const ESCENA = readFileSync(
    new URL('../src/presentacion/vistas/escenaJuego.js', import.meta.url),
    'utf8'
);
const CONTROLADOR = readFileSync(
    new URL('../src/presentacion/controladores/controladorPartida.js', import.meta.url),
    'utf8'
);
const HUD = readFileSync(
    new URL('../src/presentacion/vistas/hudPartida.js', import.meta.url),
    'utf8'
);
const CONFIG = readFileSync(
    new URL('../src/configuracionJuego.js', import.meta.url),
    'utf8'
);

function bloqueCss(patronInicio) {
    const inicio = CSS.indexOf(patronInicio);
    assert.ok(inicio >= 0, `No se encontró ${patronInicio}`);
    return CSS.slice(inicio);
}

test('index.html contiene radar, menú ⋮ y panel de controles sin los botones viejos', () => {
    assert.match(HTML, /id="minimapa-marco"[^>]*data-i18n-aria-label="hud\.minimapa"/);
    assert.match(HTML, /<canvas id="minimapa" class="minimapa"><\/canvas>/);
    assert.match(HTML, /id="boton-menu-hud"[^>]*aria-haspopup="menu"[^>]*aria-controls="menu-hud"/);
    assert.match(HTML, /id="menu-hud"[^>]*role="menu"/);
    assert.match(HTML, /id="opcion-audio"[^>]*role="menuitem"[^>]*data-menu="sonido"/);
    assert.match(HTML, /id="opcion-ajustes"[^>]*role="menuitem"[^>]*data-menu="ajustes"/);
    assert.match(HTML, /id="opcion-pausa"[^>]*role="menuitem"[^>]*data-menu="pausa"/);
    assert.match(HTML, /id="panel-ajustes"[^>]*role="dialog"/);
    assert.match(HTML, /data-audio="general"/);
    assert.match(HTML, /data-audio="musica"/);
    assert.match(HTML, /data-audio="efectos"/);

    assert.doesNotMatch(HTML, /id="boton-sonido"/);
    assert.doesNotMatch(HTML, /id="boton-ajustes"/);
    assert.doesNotMatch(HTML, /id="panel-audio"/);
    assert.doesNotMatch(HTML, /icon_sound/);
});

test('CSS del HUD fija radar 108/74, controles de 30px y landscape seguro', () => {
    assert.match(CSS, /\.minimapa-marco\s*\{[^}]*width:\s*108px;[^}]*height:\s*108px;/s);
    assert.match(CSS, /\.con-pantalla \.minimapa-marco\s*\{[^}]*display:\s*none\s*!important;/s);
    assert.match(CSS, /\.con-pantalla \.menu-hud,\s*\.con-pantalla \.panel-ajustes\s*\{[^}]*display:\s*none\s*!important;/s);

    const selector = bloqueCss('.selector-idioma {');
    assert.match(selector, /\.selector-idioma\s*\{[^}]*height:\s*30px;/s);
    const boton = bloqueCss('.boton-hud {');
    assert.match(boton, /\.boton-hud\s*\{[^}]*width:\s*30px;[^}]*height:\s*30px;/s);

    const angosto = bloqueCss('@media (max-width: 900px)');
    assert.match(angosto, /\.minimapa-marco\s*\{[^}]*width:\s*74px;[^}]*height:\s*74px;/s);

    const landscape = bloqueCss('@media (orientation: landscape) and (max-height: 520px)');
    assert.match(
        landscape,
        /\.controles-tactiles\s*\{[^}]*bottom:\s*calc\(48px \+ env\(safe-area-inset-bottom,\s*0px\)\);/s
    );
    assert.match(
        landscape,
        /\.controles-movimiento\s*\{[^}]*left:\s*calc\(28px \+ env\(safe-area-inset-left,\s*0px\)\);/s
    );
    assert.match(
        landscape,
        /\.controles-apuntado\s*\{[^}]*right:\s*calc\(34px \+ env\(safe-area-inset-right,\s*0px\)\);/s
    );
    assert.match(landscape, /\.joystick\s*\{[^}]*width:\s*80px;[^}]*height:\s*80px;[^}]*opacity:\s*0\.72;/s);
    assert.match(landscape, /\.joystick\.activo,\s*\.joystick\.disparando\s*\{[^}]*opacity:\s*1;/s);
    assert.match(
        landscape,
        /\.minimapa-marco\s*\{[^}]*top:\s*calc\(44px \+ env\(safe-area-inset-top,\s*0px\)\);[^}]*width:\s*74px;[^}]*height:\s*74px;/s
    );
});

test('InterfazJuego cablea Audio, Controles/Ajustes y Pausa sin IDs viejos', () => {
    assert.match(INTERFAZ, /const botonMenuHud = objetivo\.closest\('#boton-menu-hud'\)/);
    assert.match(INTERFAZ, /opcionMenuHud = objetivo\.closest\('#menu-hud \[data-menu\]'\)/);
    assert.match(INTERFAZ, /accion === 'ajustes'/);
    assert.match(INTERFAZ, /accion === 'sonido'/);
    assert.match(INTERFAZ, /accion === 'pausa'/);
    assert.match(INTERFAZ, /alAlternarSonido\?\.\(\)/);
    assert.match(INTERFAZ, /alPausar\?\.\(\)/);
    assert.match(INTERFAZ, /#alternarPanelAjustes/);
    assert.doesNotMatch(INTERFAZ, /boton-sonido|boton-ajustes|panel-audio|iconoSonido|panelAudio/);
});

test('EscenaJuego integra HUD compacto, radar y banner de oleada', () => {
    assert.match(ESCENA, /construirTextosHud\(/);
    assert.match(ESCENA, /crearModeloMinimapa\(/);
    assert.match(ESCENA, /dibujarMinimapa\(/);
    assert.match(ESCENA, /obtenerDatosRadar\(/);
    assert.match(ESCENA, /consumirAvisoOleada\?\.\(\)/);
    assert.match(ESCENA, /DURACION_AVISO_OLEADA_MS/);
    assert.match(ESCENA, /formatearAvisoOleada\(/);
    assert.match(ESCENA, /#actualizarRadar\(dt\)/);
    assert.match(ESCENA, /INTERVALO_RADAR\s*=\s*1\s*\/\s*15/);
});

test('el intento de disparo sin munición emite aviso y la escena resalta el HUD', () => {
    assert.match(CONTROLADOR, /#registrarIntentoDisparoSinMunicion\(/);
    assert.match(CONTROLADOR, /municionActual <= 0/);
    assert.match(CONTROLADOR, /consumirAvisoSinMunicion\(\)/);
    assert.match(ESCENA, /consumirAvisoSinMunicion\?\.\(\)/);
    assert.match(ESCENA, /DURACION_RESALTADO_SIN_MUNICION\s*=\s*0\.3/);
    assert.match(ESCENA, /#textoMunicionHud\(\)/);
    assert.match(
        ESCENA,
        /setColor\(activo \? COLOR_ALERTA_SIN_MUNICION : COLOR_TEXTO\)/
    );
    assert.match(CONFIG, /COLOR_ALERTA_SIN_MUNICION\s*=\s*'#[0-9a-fA-F]{6}'/);
});

test('el aviso sin munición persiste como RECARGANDO y el toque en el HUD recarga', () => {
    assert.match(CONTROLADOR, /#recargaHudActiva\s*=\s*true/);
    assert.match(CONTROLADOR, /#recargandoHud\(\)/);
    assert.match(CONTROLADOR, /arma\.recargando \|\| \(this\.#recargaHudActiva/);
    assert.match(CONTROLADOR, /recargando:\s*this\.#recargandoHud\(\)/);
    assert.match(CONTROLADOR, /solicitarRecargaManual\(\)\s*\{/);
    assert.match(CONTROLADOR, /iniciarRecargaManual\(\)/);

    assert.match(ESCENA, /#alPulsarPuntero/);
    assert.match(ESCENA, /#tocarZonaHud\(/);
    assert.match(ESCENA, /solicitarRecargaManual\?\.\(\)/);
    assert.match(ESCENA, /input\.on\('pointerdown', this\.#alPulsarPuntero\)/);

    assert.match(HUD, /hud\.recargando/);
    assert.match(HUD, /function conRecarga\(/);
});
