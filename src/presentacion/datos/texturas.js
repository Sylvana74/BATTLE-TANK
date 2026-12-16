/**
 * Catálogo de texturas del escenario.
 *
 * Las claves son las que usan `niveles.json`, `TIPOS_MURO` y las decoraciones.
 * La escena carga todo el catálogo y las pruebas validan que cada textura
 * referenciada exista acá y que el archivo esté en disco.
 */
export const TEXTURAS_TILES = Object.freeze({
    // Ciudad moderna (spritesheet de 16x16, se carga como spritesheet)
    ciudad: 'assets/graficos/ciudad/tilemap_packed.png',

    // Suelos base
    tileGrass1: 'assets/graficos/tiles/tileGrass1.png',
    tileGrass2: 'assets/graficos/tiles/tileGrass2.png',
    tileSand1: 'assets/graficos/tiles/tileSand1.png',
    tileSand2: 'assets/graficos/tiles/tileSand2.png',

    // Caminos y transiciones sobre pasto
    tileGrass_roadEast: 'assets/graficos/tiles/tileGrass_roadEast.png',
    tileGrass_roadNorth: 'assets/graficos/tiles/tileGrass_roadNorth.png',
    tileGrass_roadCrossing: 'assets/graficos/tiles/tileGrass_roadCrossing.png',
    tileGrass_roadCrossingRound: 'assets/graficos/tiles/tileGrass_roadCrossingRound.png',
    tileGrass_roadCornerLL: 'assets/graficos/tiles/tileGrass_roadCornerLL.png',
    tileGrass_roadCornerLR: 'assets/graficos/tiles/tileGrass_roadCornerLR.png',
    tileGrass_roadCornerUL: 'assets/graficos/tiles/tileGrass_roadCornerUL.png',
    tileGrass_roadCornerUR: 'assets/graficos/tiles/tileGrass_roadCornerUR.png',
    tileGrass_roadSplitE: 'assets/graficos/tiles/tileGrass_roadSplitE.png',
    tileGrass_roadSplitN: 'assets/graficos/tiles/tileGrass_roadSplitN.png',
    tileGrass_roadSplitS: 'assets/graficos/tiles/tileGrass_roadSplitS.png',
    tileGrass_roadSplitW: 'assets/graficos/tiles/tileGrass_roadSplitW.png',
    tileGrass_roadTransitionE: 'assets/graficos/tiles/tileGrass_roadTransitionE.png',
    tileGrass_roadTransitionW: 'assets/graficos/tiles/tileGrass_roadTransitionW.png',
    tileGrass_roadTransitionN: 'assets/graficos/tiles/tileGrass_roadTransitionN.png',
    tileGrass_roadTransitionS: 'assets/graficos/tiles/tileGrass_roadTransitionS.png',

    // Transición de terreno pasto → arena
    tileGrass_transitionE: 'assets/graficos/tiles/tileGrass_transitionE.png',

    // Caminos y transiciones sobre arena
    tileSand_roadEast: 'assets/graficos/tiles/tileSand_roadEast.png',
    tileSand_roadNorth: 'assets/graficos/tiles/tileSand_roadNorth.png',
    tileSand_roadCrossing: 'assets/graficos/tiles/tileSand_roadCrossing.png',
    tileSand_roadCrossingRound: 'assets/graficos/tiles/tileSand_roadCrossingRound.png',
    tileSand_roadCornerLL: 'assets/graficos/tiles/tileSand_roadCornerLL.png',
    tileSand_roadCornerLR: 'assets/graficos/tiles/tileSand_roadCornerLR.png',
    tileSand_roadCornerUL: 'assets/graficos/tiles/tileSand_roadCornerUL.png',
    tileSand_roadCornerUR: 'assets/graficos/tiles/tileSand_roadCornerUR.png',
    tileSand_roadSplitE: 'assets/graficos/tiles/tileSand_roadSplitE.png',
    tileSand_roadSplitN: 'assets/graficos/tiles/tileSand_roadSplitN.png',
    tileSand_roadSplitS: 'assets/graficos/tiles/tileSand_roadSplitS.png',
    tileSand_roadSplitW: 'assets/graficos/tiles/tileSand_roadSplitW.png',

    // Vías
    viaChica: 'assets/graficos/tiles/tracksSmall.png',
    viaGrande: 'assets/graficos/tiles/tracksLarge.png',
    viaDoble: 'assets/graficos/tiles/tracksDouble.png',

    // Árboles
    arbolGrande: 'assets/graficos/tiles/treeGreen_large.png',
    arbolChico: 'assets/graficos/tiles/treeGreen_small.png',
    arbolGrandeSeco: 'assets/graficos/tiles/treeBrown_large.png',
    arbolChicoSeco: 'assets/graficos/tiles/treeBrown_small.png',
    hojaVerde: 'assets/graficos/tiles/treeGreen_leaf.png',
    ramasVerdes: 'assets/graficos/tiles/treeGreen_twigs.png',
    hojaSeca: 'assets/graficos/tiles/treeBrown_leaf.png',
    ramasSecas: 'assets/graficos/tiles/treeBrown_twigs.png',

    // Obstáculos y props
    cajaMadera: 'assets/graficos/tiles/crateWood.png',
    cajaMetal: 'assets/graficos/tiles/crateMetal.png',
    barrilVerde: 'assets/graficos/tiles/barrelGreen_top.png',
    barrilRojo: 'assets/graficos/tiles/barrelRed_top.png',
    barrilNegro: 'assets/graficos/tiles/barrelBlack_top.png',
    barrilOxido: 'assets/graficos/tiles/barrelRust_top.png',
    sacosArena: 'assets/graficos/tiles/sandbagBrown.png',
    cercoRojo: 'assets/graficos/tiles/fenceRed.png',
    cercoAmarillo: 'assets/graficos/tiles/fenceYellow.png',
    barricadaMadera: 'assets/graficos/tiles/barricadeWood.png',
    barricadaMetal: 'assets/graficos/tiles/barricadeMetal.png',

    // Marcas del terreno
    alambreRecto: 'assets/graficos/tiles/wireStraight.png',
    alambreTorcido: 'assets/graficos/tiles/wireCrooked.png',
    derrameGrande: 'assets/graficos/tiles/oilSpill_large.png',
    derrameChico: 'assets/graficos/tiles/oilSpill_small.png'
});
