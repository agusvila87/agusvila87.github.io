// =====================================================================
// textos.js - los textos del anuncio en inglés y en español neutro.
// Salen de la tabla de localización del juego (Language_EN / Language_ES)
// cuando existen; el español del juego usa voseo ("Elegí") y acá va
// neutro ("Elige") porque el anuncio es para Latam. La letra m6x11plus no
// tiene la flecha "->" ni el punto medio: la flecha se dibuja a mano.
// =====================================================================
window.NOCTIS_TEXTOS = {
  en: {
    arrastrar: "DRAG TO DEFEND THE CORE",
    hudGalaxia: "GALAXY {0} - WAVE {1}/{2}",
    combo: "COMBO ×{0}",
    oleada: "WAVE {0}",
    horda: "HORDE!",
    galaxiaSuperada: "GALAXY CLEARED",
    nucleoCaido: "CORE DOWN",
    cartasTitulo: "CHOOSE A CARD",
    cartasSub: "It stays with you until the galaxy ends",
    comun: "COMMON", rara: "RARE", epica: "EPIC",
    ofensiva: "OFFENSE", proyectiles: "PROJECTILES",
    fiebre: "FEVER", fiebreEf: "faster combo",
    chispa: "SPARK", chispaEf: "chance to shoot lightning",
    enjambre: "DOUBLE SWARM", enjambreEf: "projectiles per shot",
    lema: "DEFEND THE CORE. GROW FOREVER.",
    otraVez: "PLAY AGAIN"
  },
  es: {
    arrastrar: "ARRASTRÁ PARA DEFENDER EL NÚCLEO",
    hudGalaxia: "GALAXIA {0} - OLEADA {1}/{2}",
    combo: "COMBO ×{0}",
    oleada: "OLEADA {0}",
    horda: "¡HORDA!",
    galaxiaSuperada: "GALAXIA SUPERADA",
    nucleoCaido: "NÚCLEO CAÍDO",
    cartasTitulo: "ELEGÍ UNA CARTA",
    cartasSub: "Te acompaña hasta el final de la galaxia",
    comun: "COMÚN", rara: "RARA", epica: "ÉPICA",
    ofensiva: "OFENSIVA", proyectiles: "PROYECTILES",
    fiebre: "FIEBRE", fiebreEf: "combo más rápido",
    chispa: "CHISPA", chispaEf: "de chance de lanzar un rayo",
    enjambre: "DOBLE ENJAMBRE", enjambreEf: "proyectiles por disparo",
    lema: "DEFENDÉ EL NÚCLEO. CRECÉ SIN LÍMITES.",
    otraVez: "JUGAR DE NUEVO"
  }
};
