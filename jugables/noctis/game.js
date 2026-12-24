// =====================================================================
// game.js - NOCTIS, anuncio jugable (HTML5 playable de Google Ads)
// ---------------------------------------------------------------------
// Un mini NOCTIS de 25-30 s dibujado entero por código en un canvas 2D.
// El jugador arrastra el dedo: el dedo es el CAMPO, un círculo que cada
// 0,09 s le hace un tick de daño a todo ente que toca, con un COMBO que
// sube con cada tick que pega (x3 como tope) y se corta si pasan 0,48 s
// sin pegar. Los entes caminan hacia el NÚCLEO del centro; si lo tocan,
// le sacan vida. Es la misma regla que FieldController.cs y CoreHealth.cs.
//
// QUÉ SE COPIÓ DEL JUEGO (solo lectura, ver LEEME.md):
//   - Números: BalanceConfig.asset (campo, tick, combo, núcleo, Enjambre,
//     velocidad base x1,5) y las fichas Enemy_*.asset (vida, velocidad,
//     daño, escala, dash del Errante, crías de la Fisura, escudo del Colapso).
//   - Formas y medidas: spec §5 "Formas de los entes" (D = 0,8 x escala).
//   - Colores: los HDR de las fichas, pasados a como se ven con el bloom.
//   - Cartas: Fiebre, Chispa y Doble enjambre con sus valores reales y el
//     salto "lo que tenés -> lo que vas a tener" (carta_salto, 1.0.10).
//   - Sonido: las recetas de CatalogoDeSonidos.asset sintetizadas con la
//     misma cuenta que SintetizadorDeSonidos.cs, y el drone en loop.
//   - El Ente del cartel final: la misma cuenta que generar_splash.py.
//
// CÓMO VA LA PARTIDA (segundos de juego; la carta pausa el reloj):
//   0-2,5   mano del tutorial + "Arrastra para defender el núcleo"
//   0-9     Galaxia 1, oleadas 1 a 3 (Motas, Errantes, Fisuras)
//   9       ELIGE UNA CARTA (3 cartas; si nadie toca en 3 s elige la mano)
//   9-14    oleadas 4 y 5 con la carta puesta (Colapsos y Devoradores)
//   14-23,5 salto a la Galaxia 1045: Frenesí, horda, Supernova, Eco y
//           Órbita (el caos de las galaxias altas)
//   23,5    GALAXIA SUPERADA, todo estalla y sale el cartel final.
// Si el núcleo cae antes, también sale el cartel final.
// Si nadie toca durante 3 s, juega solo el dedo de demo (con la mano).
//
// RENDIMIENTO: devicePixelRatio con tope 2, entes y brillos pre-dibujados
// en sprites (nada de shadowBlur por cuadro), topes de partículas, entes
// y proyectiles, y el bucle se frena con la pestaña oculta.
// =====================================================================
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Idioma y textos
  // ------------------------------------------------------------------
  var parametros = {};
  try {
    location.search.replace(/^\?/, '').split('&').forEach(function (p) {
      var kv = p.split('=');
      if (kv[0]) parametros[kv[0]] = decodeURIComponent(kv[1] || '');
    });
  } catch (e) { /* sin parámetros */ }
  var IDIOMA = window.NOCTIS_LANG || parametros.lang || 'en';
  var TX = window.NOCTIS_TEXTOS[IDIOMA] || window.NOCTIS_TEXTOS.en;
  function fmt(s) {
    var a = arguments;
    return s.replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1]; });
  }

  // ------------------------------------------------------------------
  // Azar con semilla: la partida de demo sale siempre igual (sirve para
  // grabar el video y para comparar) pero cada jugada humana varía igual
  // porque depende de dónde toca.
  // ------------------------------------------------------------------
  var semilla = 87;
  function azar() {
    semilla = (semilla + 0x6D2B79F5) | 0;
    var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function entre(a, b) { return a + (b - a) * azar(); }
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function suave(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  // ------------------------------------------------------------------
  // Números del juego (BalanceConfig.asset y spec §3). Los "del anuncio"
  // son el jugador de mitad de partida que se muestra: campo un poco más
  // grande y carga del Enjambre más corta, como con algunos nodos del Árbol.
  // ------------------------------------------------------------------
  var JUEGO = {
    velocidadBase: 1.5,        // BalanceConfig.velocidadBase
    radioBaseCampo: 0.96,      // radio del campo sin Amplitud
    intervaloTick: 0.09,       // intervaloBaseTick
    danioPorTick: 6,           // danioBasePorTick
    comboSuma: 0.04,           // comboSumaPorTick
    comboMaximo: 3,            // comboMultiplicadorMaximoBase
    comboCorte: 0.48,          // comboTiempoDeCorte
    vidaNucleo: 100,           // vidaBaseNucleo
    radioNucleo: 1,            // radioNucleo
    cargaEnjambre: 3,          // tiempoDeCargaBase
    proyectilesPorDisparo: 2,  // proyectilesPorDisparoBase
    danioProyectil: 8,         // danioProyectilBase
    velocidadProyectil: 8,     // velocidadProyectil (u/s)
    giroProyectil: 180,        // grados por segundo
    camara: 10,                // tamaño ortográfico de la cámara
    multFrenesi: 2             // el Frenesí duplica la velocidad del juego
  };
  var ANUNCIO = {
    radioCampoInicial: 1.2,
    cargaEnjambre: 1.7,
    radioCampoCaos: 1.7,       // el tope del juego es 15 % del ancho visible
    camaraCaos: 12.5
  };

  // Fichas Enemy_*.asset. color = cómo se ve con el bloom; brillo = el halo.
  var ENTES = {
    mota:      { vida: 30,  vel: 1,   danio: 8,  escala: 1,    forma: 'circulo',   color: '#FF62CF', brillo: '#FF2FB4' },
    errante:   { vida: 15,  vel: 2.2, danio: 6,  escala: 0.75, forma: 'triangulo', color: '#FBEBFF', brillo: '#D77CFF', dash: true },
    devorador: { vida: 150, vel: 0.5, danio: 20, escala: 2,    forma: 'hexagono',  color: '#FF22E0', brillo: '#FF00CC', adentro: '#E8178E' },
    fisura:    { vida: 50,  vel: 0.9, danio: 10, escala: 1,    forma: 'tres',      color: '#E452F7', brillo: '#B32CFF', crias: 3 },
    colapso:   { vida: 60,  vel: 0.8, danio: 10, escala: 1.2,  forma: 'cuadrado',  color: '#B8FAFF', brillo: '#19DFFF', anillo: '#8EF3FF', escudo: 60 }
  };

  // Colores de la guía de estilo (Estilo-NOCTIS.md).
  var COL = {
    fondo: '#07060D', panel: '#0E0D18', boton2: '#11101C', borde2: '#3A3756',
    texto: '#E9E6F5', texto2: '#A9A5C2', reactor: '#4CC9F0', monedas: '#FFD34D',
    frenesi: '#FFB547', vida: '#5BE38A', jefe: '#FF4D5E',
    ofensiva: '#FF4D5E', proyectiles: '#4CC9F0', orbita: '#7B61FF',
    comun: '#8C88A8', rara: '#3D7BFF', epica: '#C77DFF', combo: '#BFF3FF'
  };

  // ------------------------------------------------------------------
  // Lienzo, tamaño y cámara
  // ------------------------------------------------------------------
  var lienzo = document.getElementById('juego');
  var ctx = lienzo.getContext('2d');
  var W = 1, H = 1, DPR = 1, S = 1, OX = 0;   // S = escala de la UI de 1080x1920
  var camara = JUEGO.camara, PPU = 1, PPU0 = 1; // píxeles por unidad (y los de los sprites)
  var temblor = 0, temblorX = 0, temblorY = 0;
  var tieneLetterSpacing = 'letterSpacing' in ctx;

  function medir() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    lienzo.width = Math.round(W * DPR);
    lienzo.height = Math.round(H * DPR);
    S = Math.min(W / 1080, H / 1920);
    OX = (W - 1080 * S) / 2;
    PPU0 = H / (2 * JUEGO.camara);
    fondos = null;
    sprites = null;
  }
  // Mundo -> pantalla (y crece hacia abajo, el núcleo está en el centro).
  function px(x) { return W / 2 + (x * PPU) + temblorX; }
  function py(y) { return H / 2 + (y * PPU) + temblorY; }
  function mundoX(sx) { return (sx - W / 2) / PPU; }
  function mundoY(sy) { return (sy - H / 2) / PPU; }
  function medioAncho() { return camara * W / H; }

  // ------------------------------------------------------------------
  // Sprites pre-dibujados (el brillo se hornea una vez, no en cada cuadro)
  // ------------------------------------------------------------------
  var sprites = null, fondos = null, cacheBrillo = {}, cacheEstrella = {};

  function nuevoLienzo(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  // Aclara un color hacia el blanco (k de 0 a 1).
  function haciaBlanco(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * k); g = Math.round(g + (255 - g) * k); b = Math.round(b + (255 - b) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function conAlfa(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // El camino de cada forma, mirando hacia +x (spec §5).
  function trazarForma(c, forma, D) {
    c.beginPath();
    if (forma === 'circulo') {
      c.arc(0, 0, D / 2, 0, TAU);
    } else if (forma === 'triangulo') {
      var L = 1.65 * D, B = 0.95 * D;   // isósceles, centrado en su baricentro
      c.moveTo(L * 2 / 3, 0); c.lineTo(-L / 3, B / 2); c.lineTo(-L / 3, -B / 2); c.closePath();
    } else if (forma === 'hexagono') {
      trazarHexagono(c, 0.545 * D);
    } else if (forma === 'tres') {
      var r = 0.577 * D / 2;            // uno adelante y dos atrás
      c.moveTo(0.34 * D + r, 0); c.arc(0.34 * D, 0, r, 0, TAU);
      c.moveTo(-0.17 * D + r, 0.32 * D); c.arc(-0.17 * D, 0.32 * D, r, 0, TAU);
      c.moveTo(-0.17 * D + r, -0.32 * D); c.arc(-0.17 * D, -0.32 * D, r, 0, TAU);
    } else if (forma === 'cuadrado') {
      var l = 0.85 * D;
      c.rect(-l / 2, -l / 2, l, l);
    }
  }
  function trazarHexagono(c, R) {
    for (var i = 0; i < 6; i++) {
      var a = i * TAU / 6;
      if (i === 0) c.moveTo(R * Math.cos(a), R * Math.sin(a)); else c.lineTo(R * Math.cos(a), R * Math.sin(a));
    }
    c.closePath();
  }

  function crearSpriteDeEnte(tipo) {
    var d = ENTES[tipo];
    var D = 0.8 * d.escala * PPU0;
    var pad = Math.max(8, D * 0.55);
    var lado = 2 * (1.15 * D + pad);
    var c = nuevoLienzo(lado, lado), g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    // Halo (el bloom del juego) en dos pasadas.
    g.shadowColor = d.brillo;
    g.shadowBlur = pad * 0.9;
    g.fillStyle = d.color;
    trazarForma(g, d.forma, D); g.fill();
    g.shadowBlur = pad * 0.45;
    g.fill();
    g.shadowBlur = 0;
    // El cuerpo, con el centro apenas aclarado (los colores HDR del juego "queman").
    g.fillStyle = haciaBlanco(d.color, 0.12);
    trazarForma(g, d.forma, D); g.fill();
    if (d.adentro) { // Devorador: hexágono de adentro al 69 %, más oscuro
      g.fillStyle = d.adentro;
      g.beginPath(); trazarHexagono(g, 0.545 * D * 0.69); g.fill();
    }
    return { c: c, mitad: c.width / 2 };
  }

  // Un brillo redondo (gradiente) por color, para núcleo, chispas y explosiones.
  function brillo(color) {
    var s = cacheBrillo[color];
    if (s) return s;
    var c = nuevoLienzo(64, 64), g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, conAlfa(color, 1));
    gr.addColorStop(0.25, conAlfa(color, 0.55));
    gr.addColorStop(1, conAlfa(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    cacheBrillo[color] = c;
    return c;
  }
  // Estrellita de 5 puntas (las del pack retro se ven así al morir un ente).
  function estrella(color) {
    var s = cacheEstrella[color];
    if (s) return s;
    var c = nuevoLienzo(32, 32), g = c.getContext('2d');
    g.translate(16, 16);
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? 14 : 6, a = -Math.PI / 2 + i * Math.PI / 5;
      if (i === 0) g.moveTo(r * Math.cos(a), r * Math.sin(a)); else g.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    g.closePath();
    g.fillStyle = color; g.fill();
    cacheEstrella[color] = c;
    return c;
  }

  function crearSpriteDelNucleo() {
    var R = JUEGO.radioNucleo * PPU0;
    var lado = R * 4.4;
    var c = nuevoLienzo(lado, lado), g = c.getContext('2d');
    var m = c.width / 2;
    var gr = g.createRadialGradient(m, m, R * 0.5, m, m, R * 2.2);
    gr.addColorStop(0, 'rgba(76,201,240,0.55)');
    gr.addColorStop(0.45, 'rgba(76,201,240,0.18)');
    gr.addColorStop(1, 'rgba(76,201,240,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    g.shadowColor = '#4CC9F0'; g.shadowBlur = R * 0.5;
    g.strokeStyle = '#9FF4FF'; g.lineWidth = R * 0.13;
    g.beginPath(); g.arc(m, m, R * 0.98, 0, TAU); g.stroke();
    g.shadowBlur = R * 0.35; g.shadowColor = '#BFF8FF';
    var gi = g.createRadialGradient(m, m, 0, m, m, R * 0.9);
    gi.addColorStop(0, '#FFFFFF');
    gi.addColorStop(0.55, '#F2FEFF');
    gi.addColorStop(0.8, '#A9F2FF');
    gi.addColorStop(1, 'rgba(110,225,250,0.85)');
    g.fillStyle = gi;
    g.beginPath(); g.arc(m, m, R * 0.88, 0, TAU); g.fill();
    return { c: c, mitad: m };
  }

  // La hoja de la Órbita (rama Órbita, #7B61FF).
  function crearSpriteDeHoja() {
    var L = 0.7 * PPU0, A = 0.22 * PPU0, pad = 10;
    var c = nuevoLienzo(L * 2 + pad * 2, L * 2 + pad * 2), g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    g.shadowColor = COL.orbita; g.shadowBlur = pad;
    g.fillStyle = '#B6A8FF';
    g.beginPath(); g.moveTo(L, 0); g.lineTo(0, A); g.lineTo(-L * 0.6, 0); g.lineTo(0, -A); g.closePath();
    g.fill(); g.fill();
    return { c: c, mitad: c.width / 2 };
  }

  function crearSprites() {
    sprites = { entes: {} };
    for (var t in ENTES) sprites.entes[t] = crearSpriteDeEnte(t);
    sprites.nucleo = crearSpriteDelNucleo();
    sprites.hoja = crearSpriteDeHoja();
  }

  // El fondo: casi negro con estrellitas y una nebulosa del color del sector.
  function pintarFondo(c1, c2) {
    var c = nuevoLienzo(W * DPR, H * DPR), g = c.getContext('2d');
    var w = c.width, h = c.height;
    g.fillStyle = COL.fondo; g.fillRect(0, 0, w, h);
    var gr = g.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, Math.max(w, h) * 0.55);
    gr.addColorStop(0, c1); gr.addColorStop(1, 'rgba(7,6,13,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    var gb = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.8);
    gb.addColorStop(0, 'rgba(7,6,13,0)'); gb.addColorStop(1, c2);
    g.fillStyle = gb; g.fillRect(0, 0, w, h);
    var viejaSemilla = semilla; semilla = 55;
    var p = Math.max(2, Math.round(3 * S * DPR * 1.6));
    for (var i = 0; i < 70; i++) {
      var x = azar() * w, y = azar() * h, b = 0.15 + azar() * 0.35;
      g.fillStyle = 'rgba(150,190,220,' + b + ')';
      if (azar() < 0.15) { // las de cruz
        g.fillRect(x - p, y, p * 3, p * 0.6 + 1); g.fillRect(x + p * 0.2, y - p, p * 0.6 + 1, p * 2.6);
      } else {
        g.fillRect(x, y, p, p);
      }
    }
    semilla = viejaSemilla;
    return c;
  }
  function crearFondos() {
    fondos = {
      // Galaxia 1: Sector 1, "Nebulosa Ámbar" (ámbar con un poco de cian).
      a: pintarFondo('rgba(40,58,66,0.55)', 'rgba(70,40,10,0.55)'),
      // Galaxias altas: carmesí y violeta, como el sin fin.
      b: pintarFondo('rgba(46,30,70,0.6)', 'rgba(110,10,40,0.6)')
    };
  }

  // ------------------------------------------------------------------
  // Sonido: el sintetizador del juego pasado a WebAudio
  // (CatalogoDeSonidos.asset + SintetizadorDeSonidos.cs). Solo arranca
  // después del primer toque, como pide Google.
  // forma: 0 seno, 1 cuadrada, 2 diente de sierra, 3 triangular.
  // notas: [retardo, semitonos, duración, volumen].
  // ------------------------------------------------------------------
  var RECETAS = {
    tick:      { forma: 1, fi: 900, ff: 680, arm: 0, ruido: 0.18, dur: 0.03, at: 0.002, ca: 0.022, vol: 0.12, voces: 2, tope: 0 },
    muerte:    { forma: 2, fi: 520, ff: 150, arm: 1, ruido: 0.28, dur: 0.12, at: 0.002, ca: 0.1, vol: 0.26, voces: 3, tope: 12 },
    golpe:     { forma: 0, fi: 190, ff: 48, arm: 2, ruido: 0.14, dur: 0.5, at: 0.004, ca: 0.38, vol: 0.6, voces: 2, tope: 4 },
    disparo:   { forma: 1, fi: 1250, ff: 480, arm: 1, ruido: 0.1, dur: 0.07, at: 0.002, ca: 0.055, vol: 0.18, voces: 2, tope: 10 },
    carta:     { forma: 3, fi: 523.25, ff: 0, arm: 2, ruido: 0, dur: 0.22, at: 0.008, ca: 0.18, vol: 0.19, voces: 2, tope: 0,
                 notas: [[0, 0, 0.26, 0.8], [0.06, 4, 0.26, 0.8], [0.12, 7, 0.28, 0.9], [0.18, 12, 0.34, 1]] },
    oleada:    { forma: 3, fi: 440, ff: 0, arm: 1, ruido: 0, dur: 0.18, at: 0.008, ca: 0.15, vol: 0.34, voces: 0, tope: 0,
                 notas: [[0, 0, 0.18, 0.85], [0.15, 7, 0.3, 1]] },
    galaxia:   { forma: 1, fi: 392, ff: 0, arm: 2, ruido: 0, dur: 0.18, at: 0.01, ca: 0.15, vol: 0.42, voces: 0, tope: 0,
                 notas: [[0, 0, 0.16, 0.8], [0.14, 4, 0.16, 0.8], [0.28, 7, 0.16, 0.9], [0.42, 12, 0.55, 1], [0.42, 16, 0.55, 0.5]] },
    moneda:    { forma: 3, fi: 988, ff: 0, arm: 1, ruido: 0, dur: 0.12, at: 0.002, ca: 0.07, vol: 0.14, voces: 3, tope: 10,
                 notas: [[0, 0, 0.05, 0.7], [0.04, 5, 0.1, 1]] },
    clic:      { forma: 1, fi: 1100, ff: 800, arm: 0, ruido: 0.06, dur: 0.04, at: 0.002, ca: 0.03, vol: 0.08, voces: 2, tope: 12 },
    eco:       { forma: 3, fi: 620, ff: 190, arm: 1, ruido: 0.03, dur: 0.32, at: 0.004, ca: 0.22, vol: 0.2, voces: 2, tope: 4 },
    supernova: { forma: 2, fi: 300, ff: 60, arm: 2, ruido: 0.28, dur: 0.42, at: 0.003, ca: 0.32, vol: 0.26, voces: 2, tope: 4 }
  };
  // El drone de la música de respaldo (receta DroneAmbiental).
  var DRONE = { forma: 3, fi: 55, arm: 2, ruido: 0.02, dur: 4, vol: 0.7, latidos: 2, profundidad: 0.35,
                notas: [[0, 0, 0, 1], [0, 7, 0, 0.45], [0, 12, 0, 0.22]] };
  var VOLUMEN_EFECTOS = 0.5;   // volumenGeneralSfx
  var VOLUMEN_MUSICA = 0.22;   // el juego usa 0,1125 con el slider; acá un poco más
  var FUNDIDO_AL_DESCARTAR = 0.03;
  var TOPE_DE_SONIDOS = 12;

  var audio = null; // { ctx, efectos, musica, clips, voces, ultimo }

  function formaBasica(forma, fase) {
    var v = fase / TAU; v -= Math.floor(v);
    if (forma === 0) return Math.sin(fase);
    if (forma === 1) return v < 0.5 ? 1 : -1;
    if (forma === 2) return 2 * v - 1;
    return 4 * Math.abs(v - 0.5) - 1;
  }
  function pesoArmonicos(n) { var p = 1; for (var k = 2; k <= n + 1; k++) p += 1 / k; return p; }
  function valorOnda(forma, fase, arm, peso) {
    var s = formaBasica(forma, fase);
    for (var k = 2; k <= arm + 1; k++) s += formaBasica(forma, fase * k) / k;
    return s / peso;
  }
  function envolvente(r, avance, dur) {
    var at = r.at, ca = r.ca, suma = at + ca;
    if (suma > dur && suma > 0) { at *= dur / suma; ca *= dur / suma; }
    var t = avance * dur;
    if (at > 0 && t < at) return t / at;
    var resto = dur - t;
    if (ca > 0 && resto < ca) return Math.max(0, resto / ca);
    return 1;
  }
  // Igual que SintetizadorDeSonidos.ArmarEfecto: muestra por muestra.
  function sintetizarEfecto(r, sr) {
    var notas = r.notas || [[0, 0, 0, 1]];
    var total = 0;
    notas.forEach(function (n) { total = Math.max(total, n[0] + (n[2] > 0 ? n[2] : r.dur)); });
    var datos = new Float32Array(Math.max(1, Math.ceil(total * sr)));
    var peso = pesoArmonicos(r.arm);
    notas.forEach(function (n) {
      var dur = n[2] > 0 ? n[2] : r.dur, f = Math.pow(2, n[1] / 12);
      var desde = Math.max(20, r.fi) * f, hasta = Math.max(20, (r.ff > 0 ? r.ff : r.fi) * f);
      var primera = Math.min(datos.length, Math.round(n[0] * sr)), largo = Math.max(1, Math.round(dur * sr));
      var ultima = Math.min(datos.length, primera + largo), amp = r.vol * n[3], fase = 0;
      for (var i = primera; i < ultima; i++) {
        var avance = largo > 1 ? (i - primera) / (largo - 1) : 1;
        var v = valorOnda(r.forma, fase, r.arm, peso);
        if (r.ruido > 0) v = lerp(v, Math.random() * 2 - 1, r.ruido);
        datos[i] += v * amp * envolvente(r, avance, dur);
        fase += TAU * lerp(desde, hasta, avance) / sr;
        if (fase > TAU) fase -= TAU;
      }
    });
    normalizar(datos);
    return datos;
  }
  // Igual que ArmarMusicaEnLoop: ciclos enteros para que el loop no haga clic.
  function sintetizarMusica(r, sr) {
    var muestras = Math.round(r.dur * sr), datos = new Float32Array(muestras), peso = pesoArmonicos(r.arm);
    r.notas.forEach(function (n) {
      var frec = Math.max(20, r.fi) * Math.pow(2, n[1] / 12);
      var ciclos = Math.max(1, Math.round(frec * muestras / sr));
      for (var i = 0; i < muestras; i++) {
        var v = valorOnda(r.forma, TAU * ciclos * i / muestras, r.arm, peso);
        if (r.ruido > 0) v = lerp(v, Math.random() * 2 - 1, r.ruido);
        datos[i] += v * r.vol * n[3];
      }
    });
    for (var i = 0; i < muestras; i++) {
      var caida = 0.5 - 0.5 * Math.cos(TAU * r.latidos * i / muestras);
      datos[i] *= 1 - r.profundidad * caida;
    }
    normalizar(datos);
    return datos;
  }
  function normalizar(d) {
    var pico = 0;
    for (var i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]));
    if (pico > 1) for (var j = 0; j < d.length; j++) d[j] /= pico;
  }
  function aBuffer(ac, datos, sr) {
    var b = ac.createBuffer(1, datos.length, sr);
    b.getChannelData(0).set(datos);
    return b;
  }

  function iniciarAudio() {
    if (audio) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      var ac = new AC();
      var sr = 44100;
      audio = { ctx: ac, clips: {}, voces: {}, ultimo: {}, activas: [] };
      audio.efectos = ac.createGain(); audio.efectos.gain.value = VOLUMEN_EFECTOS; audio.efectos.connect(ac.destination);
      audio.musica = ac.createGain(); audio.musica.gain.value = 0; audio.musica.connect(ac.destination);
      for (var k in RECETAS) audio.clips[k] = aBuffer(ac, sintetizarEfecto(RECETAS[k], sr), sr);
      var drone = ac.createBufferSource();
      drone.buffer = aBuffer(ac, sintetizarMusica(DRONE, sr), sr);
      drone.loop = true;
      drone.connect(audio.musica);
      drone.start();
      audio.musica.gain.setTargetAtTime(VOLUMEN_MUSICA, ac.currentTime, 0.6 / 3); // fundidoDeMusica 0,6 s
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { audio = null; }
  }

  // Reproduce un efecto respetando los frenos del catálogo: tope por
  // segundo (uno cada 1/tope s), voces por sonido y tope general; la voz
  // que deja su lugar se apaga con un fundido corto, no de golpe.
  function sonar(nombre, volumen) {
    if (!audio || pausado) return;
    var r = RECETAS[nombre], ac = audio.ctx, ahora = ac.currentTime;
    if (r.tope > 0 && audio.ultimo[nombre] !== undefined && ahora - audio.ultimo[nombre] < (1 / r.tope) * 0.75) return;
    audio.ultimo[nombre] = ahora;
    var lista = audio.voces[nombre] || (audio.voces[nombre] = []);
    if (r.voces > 0 && lista.length >= r.voces) apagarVoz(lista.shift());
    if (audio.activas.length >= TOPE_DE_SONIDOS) apagarVoz(audio.activas[0]);
    var fuente = ac.createBufferSource(), g = ac.createGain();
    fuente.buffer = audio.clips[nombre];
    g.gain.value = volumen === undefined ? 1 : volumen;
    fuente.connect(g); g.connect(audio.efectos);
    var voz = { fuente: fuente, g: g, nombre: nombre };
    lista.push(voz); audio.activas.push(voz);
    fuente.onended = function () { quitarVoz(voz); };
    fuente.start();
  }
  function quitarVoz(voz) {
    if (!voz || !audio) return;
    var l = audio.voces[voz.nombre], i = l ? l.indexOf(voz) : -1;
    if (i >= 0) l.splice(i, 1);
    i = audio.activas.indexOf(voz);
    if (i >= 0) audio.activas.splice(i, 1);
  }
  function apagarVoz(voz) {
    if (!voz) return;
    var t = audio.ctx.currentTime;
    try {
      voz.g.gain.setValueAtTime(voz.g.gain.value, t);
      voz.g.gain.linearRampToValueAtTime(0, t + FUNDIDO_AL_DESCARTAR);
      voz.fuente.stop(t + FUNDIDO_AL_DESCARTAR + 0.01);
    } catch (e) { /* ya terminó */ }
    quitarVoz(voz);
  }

  // ------------------------------------------------------------------
  // Estado de la partida
  // ------------------------------------------------------------------
  var E; // todo lo que cambia durante la partida
  var pausado = false;

  function nuevaPartida() {
    semilla = 87;
    E = {
      t: 0,                 // reloj de juego (la carta lo frena)
      tReal: 0,             // reloj de verdad (para la UI)
      fase: 'juego',        // juego | carta | final
      entes: [], proyectiles: [], particulas: [], particulasUI: [], numeros: [], monedas: [], rayos: [], ondas: [],
      vida: JUEGO.vidaNucleo, vidaMax: JUEGO.vidaNucleo, golpeNucleo: 0,
      monedasTotal: 0, monedasMostradas: 0,
      combo: 1, comboReloj: 0, tickReloj: 0,
      radioCampo: ANUNCIO.radioCampoInicial, carga: 0,
      galaxia: 1, galaxiaMostrada: 1, oleada: 1, oleadas: 5,
      aviso: null,          // { texto, t, color }
      aparicion: 0,
      frenesi: false, caos: false, mezclaFondo: 0, destello: 0,
      carta: null, cartaElegida: null, cartaPedida: false,
      supernovaReloj: 0, ecoReloj: 0, orbitaAngulo: 0,
      // Dedo: el del jugador o el de la demo.
      dedo: { activo: false, x: 0, y: 3, humano: false, id: null },
      demo: { x: 0, y: 3, vx: 0, vy: 0 },
      sinTocar: 99,         // segundos desde el último toque humano
      tocoAlgunaVez: false,
      mano: { visible: true, x: 0, y: 3, apretando: 0, onda: 0 },
      tutorial: true,
      limpieza: false, limpiezaT: 0,
      finalT: 0, finalMotivo: null,
      multMostrar: 1,       // los números grandes de las galaxias altas
      // El daño al núcleo va a la mitad: el anuncio no tiene que terminar
      // por mirar 3 s para otro lado (con la demo jugando nunca cae).
      danioMult: 1, vidaEnteMult: 1, danioNucleoMult: 0.5,
      proyectilesExtra: 0, cargaTiempo: ANUNCIO.cargaEnjambre,
      fiebre: 1, chispa: 0
    };
    // La partida arranca con la oleada en marcha: unas Motas ya en pantalla.
    for (var i = 0; i < 9; i++) {
      var a = (i / 9) * TAU + entre(-0.15, 0.15);
      var dist = entre(5.2, 7.6);
      crearEnte(i === 4 ? 'errante' : 'mota', Math.cos(a) * dist * 0.6, Math.sin(a) * dist);
    }
    panelFinal.className = 'oculto';
  }

  // ------------------------------------------------------------------
  // Entes
  // ------------------------------------------------------------------
  var TOPE_DE_ENTES = 128; // el mismo tope de entes vivos del juego (1.0.8)

  function crearEnte(tipo, x, y, vidaFactor) {
    if (E.entes.length >= TOPE_DE_ENTES) return null;
    var d = ENTES[tipo];
    var vida = d.vida * (vidaFactor || 1) * E.vidaEnteMult;
    var e = {
      tipo: tipo, d: d, x: x, y: y, vida: vida, vidaMax: vida,
      radio: 0.4 * d.escala,          // radio de choque = 0,4 x escala
      ang: Math.atan2(-y, -x), escudo: d.escudo ? d.escudo * E.vidaEnteMult : 0, escudoMax: d.escudo ? d.escudo * E.vidaEnteMult : 0,
      dashReloj: entre(0.6, 2), dash: 0, golpe: 0, muerto: false, estallido: 0, nacer: 0
    };
    E.entes.push(e);
    return e;
  }

  // Aparece justo afuera del borde visible (margenSpawnFueraDeCamara = 1 u).
  function puntoDeAparicion() {
    var hw = medioAncho() + 1, hh = camara + 1;
    var per = 2 * (hw + hh), r = azar() * per * 2;
    if (r < hw * 2) return [-hw + r, -hh];
    r -= hw * 2; if (r < hh * 2) return [hw, -hh + r];
    r -= hh * 2; if (r < hw * 2) return [hw - r, hh];
    r -= hw * 2; return [-hw, hh - r];
  }

  function elegirTipo() {
    var t = E.t, r = azar();
    if (E.caos) {
      if (r < 0.36) return 'mota';
      if (r < 0.58) return 'errante';
      if (r < 0.74) return 'fisura';
      if (r < 0.9) return 'colapso';
      return 'devorador';
    }
    if (t < 9) {
      if (t > 2 && r < 0.22) return 'errante';
      if (t > 4.5 && r < 0.34) return 'fisura';
      return 'mota';
    }
    if (r < 0.14) return 'colapso';
    if (r < 0.2) return 'devorador';
    if (r < 0.4) return 'errante';
    if (r < 0.55) return 'fisura';
    return 'mota';
  }

  function intervaloDeAparicion() {
    if (E.limpieza) return 999;
    if (E.caos) return lerp(0.11, 0.05, suave((E.t - 14) / 5));
    if (E.t < 9) return lerp(0.46, 0.27, E.t / 9);
    return 0.27;
  }

  function aparecer(dt) {
    E.aparicion -= dt;
    while (E.aparicion <= 0) {
      E.aparicion += intervaloDeAparicion();
      var p = puntoDeAparicion();
      var tipo = elegirTipo();
      var grupo = E.caos ? 1 + Math.floor(azar() * 3) : 1;
      for (var i = 0; i < grupo; i++) crearEnte(tipo, p[0] + entre(-0.8, 0.8), p[1] + entre(-0.8, 0.8));
    }
  }

  function actualizarEntes(dt) {
    var velMult = JUEGO.velocidadBase;
    for (var i = E.entes.length - 1; i >= 0; i--) {
      var e = E.entes[i];
      if (e.muerto) { E.entes.splice(i, 1); continue; }
      e.nacer = Math.min(1, e.nacer + dt * 4);
      e.golpe = Math.max(0, e.golpe - dt * 6);
      if (e.estallido > 0) e.estallido -= dt;
      var dist = Math.hypot(e.x, e.y) || 0.001;
      var dx = -e.x / dist, dy = -e.y / dist;
      var vel = e.d.vel * velMult;
      if (e.d.dash) { // Errante: cada 2 s un sprint de 0,3 s a x3
        e.dashReloj -= dt;
        if (e.dash > 0) { e.dash -= dt; vel *= 3; }
        else if (e.dashReloj <= 0) { e.dash = 0.3; e.dashReloj = 2; }
      }
      e.x += dx * vel * dt; e.y += dy * vel * dt;
      e.ang = Math.atan2(dy, dx);
      // ¿Llegó al núcleo?
      if (dist < JUEGO.radioNucleo + e.radio) {
        golpearNucleo(e);
        E.entes.splice(i, 1);
      }
    }
  }

  function golpearNucleo(e) {
    e.muerto = true;
    var danio = e.d.danio * E.danioNucleoMult;
    E.vida = Math.max(0, E.vida - danio);
    E.golpeNucleo = 1;
    temblor = Math.max(temblor, 0.35);
    sonar('golpe');
    explosion(e.x, e.y, '#FF6A7A', 10, 0.9);
    vibrar(30);
    if (E.vida <= 0 && E.fase === 'juego') terminar('nucleo');
  }

  function danarEnte(e, danio, esTick) {
    if (e.muerto) return false;
    if (e.escudo > 0 && esTick) { // Colapso: el escudo frena 70 % del tick hasta romperse
      var absorbe = danio * 0.7;
      e.escudo -= absorbe;
      danio -= absorbe;
      if (e.escudo <= 0) {
        e.escudo = 0; e.estallido = 0.29;
        anillo(e.x, e.y, ENTES.colapso.anillo, 0.56 * e.d.escala * 0.8 * 1.4, 0.29);
      }
    }
    e.vida -= danio;
    e.golpe = 1;
    if (e.vida <= 0) { matarEnte(e); return true; }
    return false;
  }

  function matarEnte(e) {
    e.muerto = true;
    var grande = e.tipo === 'devorador' ? 2.2 : (e.tipo === 'colapso' ? 1.4 : 1);
    explosion(e.x, e.y, e.d.color, Math.round(9 * grande), grande);
    sonar('muerte');
    // Monedas: salen del ente y vuelan al contador.
    var n = e.tipo === 'devorador' ? 4 : (e.tipo === 'colapso' ? 2 : 1);
    if (E.monedas.length < 60) for (var i = 0; i < n; i++) soltarMoneda(e.x, e.y);
    E.monedasTotal += n * E.multMostrar;
    if (E.numeros.length < 26) numero(e.x, e.y - e.radio, e.vidaMax * E.multMostrar * entre(0.9, 1.3));
    if (e.d.crias) { // Fisura: se parte en 3 Motas con la mitad de vida
      for (var k = 0; k < 3; k++) {
        var a = e.ang + k * TAU / 3;
        var c = crearEnte('mota', e.x + Math.cos(a) * 0.4, e.y + Math.sin(a) * 0.4, 0.5);
        if (c) c.nacer = 0.3;
      }
    }
  }

  // ------------------------------------------------------------------
  // El campo (el dedo), el combo y los ticks
  // ------------------------------------------------------------------
  function actualizarCampo(dt) {
    var dedo = E.dedo;
    if (!dedo.activo) {
      E.carga = 0;
      E.comboReloj -= dt;
      if (E.comboReloj <= 0) E.combo = 1;
      return;
    }
    E.tickReloj -= dt;
    var ticks = 0;
    while (E.tickReloj <= 0 && ticks < 2) { // ticksMaximosPorFrame = 2
      E.tickReloj += JUEGO.intervaloTick;
      ticks++;
      aplicarTick();
    }
    if (E.tickReloj < 0) E.tickReloj = 0;
    E.comboReloj -= dt;
    if (E.comboReloj <= 0) E.combo = 1;
    // Carga del Enjambre: se llena con el dedo apoyado y dispara al completarse.
    E.carga += dt / E.cargaTiempo;
    if (E.carga >= 1) { E.carga = 0; disparar(); }
  }

  function aplicarTick() {
    var dedo = E.dedo, r = E.radioCampo, pego = 0;
    var danio = JUEGO.danioPorTick * E.danioMult * E.combo;
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      if (e.muerto) continue;
      var dx = e.x - dedo.x, dy = e.y - dedo.y, rr = r + e.radio;
      if (dx * dx + dy * dy < rr * rr) {
        pego++;
        if (pego <= 6 && E.particulas.length < 420) chispa(e.x - dx * 0.3, e.y - dy * 0.3, e.d.color);
        danarEnte(e, danio, true);
      }
    }
    if (pego > 0) {
      E.combo = Math.min(JUEGO.comboMaximo, E.combo + JUEGO.comboSuma * E.fiebre);
      E.comboReloj = JUEGO.comboCorte;
      sonar('tick');
    }
    // Chispa: chance por pulso de lanzar un rayo a un ente cercano (3 u).
    if (E.chispa > 0 && azar() < E.chispa) {
      var mejor = null, md = 9;
      for (var j = 0; j < E.entes.length; j++) {
        var en = E.entes[j];
        if (en.muerto) continue;
        var d2 = (en.x - dedo.x) * (en.x - dedo.x) + (en.y - dedo.y) * (en.y - dedo.y);
        if (d2 < md && d2 > r * r * 0.5) { md = d2; mejor = en; }
      }
      if (mejor) {
        rayo(dedo.x, dedo.y, mejor.x, mejor.y);
        danarEnte(mejor, danio * 4, false);
      }
    }
  }

  // ------------------------------------------------------------------
  // Proyectiles del Enjambre: salen del campo y buscan al ente más cercano
  // ------------------------------------------------------------------
  function disparar() {
    var n = JUEGO.proyectilesPorDisparo + E.proyectilesExtra;
    var dedo = E.dedo;
    var ordenados = E.entes.filter(function (e) { return !e.muerto; }).sort(function (a, b) {
      return ((a.x - dedo.x) * (a.x - dedo.x) + (a.y - dedo.y) * (a.y - dedo.y)) - ((b.x - dedo.x) * (b.x - dedo.x) + (b.y - dedo.y) * (b.y - dedo.y));
    });
    if (!ordenados.length) return;
    for (var i = 0; i < n && E.proyectiles.length < 160; i++) { // tope de 160 proyectiles vivos
      var a = (i / n) * TAU + entre(-0.2, 0.2);
      E.proyectiles.push({
        x: dedo.x + Math.cos(a) * E.radioCampo * 0.6, y: dedo.y + Math.sin(a) * E.radioCampo * 0.6,
        ang: a, objetivo: ordenados[i % ordenados.length], vida: 5, rastro: []
      });
    }
    sonar('disparo');
  }

  function actualizarProyectiles(dt) {
    var giro = JUEGO.giroProyectil * Math.PI / 180 * (E.caos ? 2.4 : 1.6);
    var vel = JUEGO.velocidadProyectil;
    for (var i = E.proyectiles.length - 1; i >= 0; i--) {
      var p = E.proyectiles[i];
      p.vida -= dt;
      if (!p.objetivo || p.objetivo.muerto) p.objetivo = masCercano(p.x, p.y);
      if (p.objetivo) {
        var deseado = Math.atan2(p.objetivo.y - p.y, p.objetivo.x - p.x);
        var dif = Math.atan2(Math.sin(deseado - p.ang), Math.cos(deseado - p.ang));
        p.ang += clamp(dif, -giro * dt, giro * dt);
      }
      p.rastro.unshift(p.x, p.y);
      if (p.rastro.length > 10) p.rastro.length = 10;
      // El choque se mide sobre el tramo (en dos pasos), como el juego.
      var golpeo = false;
      for (var paso = 0; paso < 2 && !golpeo; paso++) {
        p.x += Math.cos(p.ang) * vel * dt / 2; p.y += Math.sin(p.ang) * vel * dt / 2;
        for (var j = 0; j < E.entes.length; j++) {
          var e = E.entes[j];
          if (e.muerto) continue;
          var rr = e.radio + 0.12;
          if ((e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) < rr * rr) {
            danarEnte(e, JUEGO.danioProyectil * E.danioMult * 1.4, false);
            explosion(p.x, p.y, COL.proyectiles, 4, 0.5);
            golpeo = true;
            break;
          }
        }
      }
      if (golpeo || p.vida <= 0 || Math.abs(p.x) > 30 || Math.abs(p.y) > 30) E.proyectiles.splice(i, 1);
    }
  }
  function masCercano(x, y) {
    var mejor = null, md = 1e9;
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      if (e.muerto) continue;
      var d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < md) { md = d; mejor = e; }
    }
    return mejor;
  }

  // ------------------------------------------------------------------
  // Lo del final de partida: Supernova, Eco y Órbita (cartas y rama del
  // Árbol que tiene un jugador de galaxias altas)
  // ------------------------------------------------------------------
  function golpeEnArea(x, y, radio, danio) {
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      if (e.muerto) continue;
      var rr = radio + e.radio;
      if ((e.x - x) * (e.x - x) + (e.y - y) * (e.y - y) < rr * rr) danarEnte(e, danio, false);
    }
  }
  function actualizarExtrasDelCaos(dt) {
    if (!E.caos) return;
    var dedo = E.dedo;
    // Supernova: explota alrededor del dedo cada 6 s de juego (nivel 3: radio 3, x10).
    E.supernovaReloj -= dt;
    if (E.supernovaReloj <= 0) {
      E.supernovaReloj = 6 / JUEGO.multFrenesi * 0.8;
      var sx = dedo.activo ? dedo.x : E.demo.x, sy = dedo.activo ? dedo.y : E.demo.y;
      golpeEnArea(sx, sy, 3, JUEGO.danioPorTick * E.danioMult * 10);
      anillo(sx, sy, '#FFE7A8', 3, 0.45);
      anillo(sx, sy, '#FF8A3D', 2.2, 0.35);
      explosion(sx, sy, '#FFC83D', 26, 2.2);
      temblor = Math.max(temblor, 0.45);
      sonar('supernova');
    }
    // Eco: un pulso desde el núcleo (nivel 3: cada 6 s).
    E.ecoReloj -= dt;
    if (E.ecoReloj <= 0) {
      E.ecoReloj = 6 / JUEGO.multFrenesi;
      golpeEnArea(0, 0, 4.2, JUEGO.danioPorTick * E.danioMult * 6);
      anillo(0, 0, '#5BE38A', 4.2, 0.6);
      sonar('eco');
    }
    // Órbita: 5 hojas que giran alrededor del núcleo.
    E.orbitaAngulo += dt * 3.2;
    for (var h = 0; h < 5; h++) {
      var a = E.orbitaAngulo + h * TAU / 5;
      golpeEnArea(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0.5, JUEGO.danioPorTick * E.danioMult * 2 * dt * 10);
    }
  }

  // ------------------------------------------------------------------
  // Efectos (partículas pixel, anillos, rayos, números, monedas)
  // ------------------------------------------------------------------
  var TOPE_DE_PARTICULAS = 520;

  function explosion(x, y, color, n, tam) {
    for (var i = 0; i < n && E.particulas.length < TOPE_DE_PARTICULAS; i++) {
      var a = azar() * TAU, v = entre(2, 6.5) * tam;
      E.particulas.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: entre(0.3, 0.6), max: 0.6,
                          tam: entre(0.08, 0.17) * Math.sqrt(tam), color: color, tipo: 0 });
    }
    var estrellas = Math.min(4, Math.round(1 + tam * 1.3));
    for (var k = 0; k < estrellas && E.particulas.length < TOPE_DE_PARTICULAS; k++) {
      var b = azar() * TAU, w = entre(1.2, 3.2) * tam;
      E.particulas.push({ x: x, y: y, vx: Math.cos(b) * w, vy: Math.sin(b) * w, vida: entre(0.45, 0.75), max: 0.75,
                          tam: entre(0.2, 0.32) * Math.sqrt(tam), color: k % 2 ? '#FFB547' : '#FFE37A', tipo: 1 });
    }
    if (E.particulas.length < TOPE_DE_PARTICULAS) {
      E.particulas.push({ x: x, y: y, vx: 0, vy: 0, vida: 0.22, max: 0.22, tam: 0.9 * tam, color: color, tipo: 2 });
    }
  }
  function chispa(x, y, color) {
    var a = azar() * TAU, v = entre(1.5, 3.5);
    E.particulas.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.2, max: 0.2, tam: 0.08, color: '#FFFFFF', tipo: 0 });
  }
  function anillo(x, y, color, radio, vida) {
    E.ondas.push({ x: x, y: y, color: color, radio: radio, vida: vida, max: vida });
  }
  function rayo(x1, y1, x2, y2) {
    var puntos = [x1, y1], n = 6;
    for (var i = 1; i < n; i++) {
      var t = i / n;
      puntos.push(lerp(x1, x2, t) + entre(-0.35, 0.35), lerp(y1, y2, t) + entre(-0.35, 0.35));
    }
    puntos.push(x2, y2);
    E.rayos.push({ p: puntos, vida: 0.16 });
  }
  function numero(x, y, valor) {
    E.numeros.push({ x: x, y: y, texto: formatear(valor), vida: 0.7 });
  }
  function soltarMoneda(x, y) {
    var a = azar() * TAU;
    E.monedas.push({ x: x, y: y, vx: Math.cos(a) * entre(1, 3), vy: Math.sin(a) * entre(1, 3), t: 0, sx: 0, sy: 0, volando: false });
  }

  function actualizarEfectos(dt, dtReal) {
    var i;
    for (i = E.particulas.length - 1; i >= 0; i--) {
      var p = E.particulas[i];
      p.vida -= dt;
      if (p.vida <= 0) { E.particulas.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.04, dt); p.vy *= Math.pow(0.04, dt);
    }
    for (i = E.ondas.length - 1; i >= 0; i--) { E.ondas[i].vida -= dt; if (E.ondas[i].vida <= 0) E.ondas.splice(i, 1); }
    for (i = E.rayos.length - 1; i >= 0; i--) { E.rayos[i].vida -= dt; if (E.rayos[i].vida <= 0) E.rayos.splice(i, 1); }
    for (i = E.numeros.length - 1; i >= 0; i--) { var n = E.numeros[i]; n.vida -= dt; n.y -= dt * 1.4; if (n.vida <= 0) E.numeros.splice(i, 1); }
    // Monedas: saltan un poquito y después vuelan al contador del HUD.
    var destinoX = OX + 46 * S, destinoY = 280 * S;
    for (i = E.monedas.length - 1; i >= 0; i--) {
      var m = E.monedas[i];
      m.t += dtReal;
      if (!m.volando) {
        m.x += m.vx * dtReal; m.y += m.vy * dtReal; m.vx *= 0.9; m.vy *= 0.9;
        if (m.t > 0.28) { m.volando = true; m.sx = px(m.x); m.sy = py(m.y); m.t = 0; }
      } else if (m.t >= 0.45) {
        E.monedas.splice(i, 1);
        sonar('moneda', 0.8);
      }
    }
    E.monedasMostradas = lerp(E.monedasMostradas, E.monedasTotal, Math.min(1, dtReal * 6));
    for (i = E.particulasUI.length - 1; i >= 0; i--) {
      var q = E.particulasUI[i];
      q.vida -= dtReal;
      if (q.vida <= 0) { E.particulasUI.splice(i, 1); continue; }
      q.x += q.vx * dtReal; q.y += q.vy * dtReal; q.vy += 900 * S * dtReal;
    }
  }

  // Números grandes con la notación del juego (K, M, B, T, AA, AB...).
  function formatear(v) {
    if (v < 1000) return String(Math.round(v));
    var e = Math.floor(Math.log(v) / Math.log(1000));
    var nombres = ['', 'K', 'M', 'B', 'T'];
    var sufijo;
    if (e < 5) sufijo = nombres[e];
    else { var k = e - 5; sufijo = String.fromCharCode(65 + Math.floor(k / 26)) + String.fromCharCode(65 + (k % 26)); }
    var m = v / Math.pow(1000, e);
    return (m < 10 ? m.toFixed(2) : (m < 100 ? m.toFixed(1) : Math.floor(m))) + sufijo;
  }

  function vibrar(ms) {
    try { if (E.tocoAlgunaVez && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* sin vibración */ }
  }

  // ------------------------------------------------------------------
  // El dedo de demo: si nadie toca, va al grupo de entes más peligroso
  // (el más cerca del núcleo y con más vecinos) y lo barre.
  // ------------------------------------------------------------------
  function actualizarDemo(dt) {
    var mejor = null, puntaje = -1, r = E.radioCampo * 1.6;
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      if (e.muerto) continue;
      if (Math.abs(e.x) > medioAncho() + 0.3 || Math.abs(e.y) > camara + 0.3) continue;
      var d = Math.hypot(e.x, e.y);
      var vecinos = 0;
      for (var j = 0; j < E.entes.length; j += 2) {
        var o = E.entes[j];
        if ((o.x - e.x) * (o.x - e.x) + (o.y - e.y) * (o.y - e.y) < r * r) vecinos++;
      }
      var s = (1 + vecinos * 0.35) / (d + 0.8);
      if (s > puntaje) { puntaje = s; mejor = e; }
    }
    var demo = E.demo, tx, ty;
    if (mejor) {
      // Apunta un poco por delante del ente (del lado del núcleo).
      var dd = Math.hypot(mejor.x, mejor.y) || 1;
      tx = mejor.x - mejor.x / dd * 0.25; ty = mejor.y - mejor.y / dd * 0.25;
    } else {
      tx = Math.cos(E.tReal * 1.3) * 2.6; ty = Math.sin(E.tReal * 1.3) * 2.6;
    }
    var ax = (tx - demo.x) * 38 - demo.vx * 9, ay = (ty - demo.y) * 38 - demo.vy * 9;
    demo.vx += ax * dt; demo.vy += ay * dt;
    var v = Math.hypot(demo.vx, demo.vy), tope = E.caos ? 22 : 15;
    if (v > tope) { demo.vx *= tope / v; demo.vy *= tope / v; }
    demo.x += demo.vx * dt; demo.y += demo.vy * dt;
  }

  // ------------------------------------------------------------------
  // La partida en el tiempo (el guion del anuncio)
  // ------------------------------------------------------------------
  function avisar(texto, color) { E.aviso = { texto: texto, t: 0, color: color || COL.texto }; }

  function guion(dt) {
    var t = E.t;
    if (E.tutorial && (t > 2.6 || E.tocoAlgunaVez)) E.tutorial = false;
    if (!E.caos && !E.cartaElegida) {
      if (E.oleada === 1 && t >= 3) { E.oleada = 2; avisar(fmt(TX.oleada, 2)); sonar('oleada'); }
      if (E.oleada === 2 && t >= 6) { E.oleada = 3; avisar(fmt(TX.oleada, 3)); sonar('oleada'); }
      if (t >= 9 && !E.cartaPedida) abrirCartas();
    }
    if (E.cartaElegida && !E.caos) {
      if (E.oleada === 3 && t >= 9.4) { E.oleada = 4; avisar(fmt(TX.oleada, 4)); sonar('oleada'); }
      if (E.oleada === 4 && t >= 12) { E.oleada = 5; avisar(fmt(TX.oleada, 5), COL.jefe); sonar('oleada'); }
      E.radioCampo = lerp(E.radioCampo, 1.38, Math.min(1, dt * 1.2));
      if (t >= 14) empezarCaos();
    }
    if (E.caos) {
      var u = suave((t - 14) / 1.3);
      // El contador de galaxias sube de 1 a 1045 (a dónde llega el juego).
      E.galaxiaMostrada = Math.max(1, Math.round(Math.pow(1045, u)));
      E.galaxia = E.galaxiaMostrada;
      E.multMostrar = Math.pow(1.0715, E.galaxia - 1);
      E.radioCampo = lerp(E.radioCampo, ANUNCIO.radioCampoCaos, Math.min(1, dt * 0.9));
      var ol = 1 + Math.min(4, Math.floor((t - 15.5) / 1.6));
      if (t > 15.5 && ol !== E.oleada) { E.oleada = ol; sonar('oleada'); }
      if (t >= 23.5 && !E.limpieza) empezarLimpieza();
    }
    if (E.limpieza) {
      E.limpiezaT += dt;
      if (E.limpiezaT > 1.9 && E.fase === 'juego') terminar('victoria');
    }
  }

  function empezarCaos() {
    E.caos = true;
    E.frenesi = true;
    E.destello = 1;
    E.oleada = 1;
    E.vidaEnteMult = 2.4;
    E.danioMult *= 3.2;
    E.danioNucleoMult = 0.22;
    E.proyectilesExtra += 4;
    E.cargaTiempo = 0.9;
    E.supernovaReloj = 0.8; E.ecoReloj = 1.6;
    E.chispa = Math.max(E.chispa, 0.12);
    avisar(TX.horda, COL.jefe);
    sonar('galaxia', 0.8);
    temblor = 0.6;
  }

  function empezarLimpieza() {
    E.limpieza = true;
    avisar(TX.galaxiaSuperada, COL.vida);
    sonar('galaxia');
    // Todo lo que queda estalla en cadena, del núcleo hacia afuera.
    E.entes.forEach(function (e) { e.estallarEn = Math.hypot(e.x, e.y) * 0.07 + entre(0, 0.25); });
  }
  function actualizarLimpieza(dt) {
    if (!E.limpieza) return;
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      if (e.muerto) continue;
      if (e.estallarEn === undefined) e.estallarEn = 0.2;
      e.estallarEn -= dt;
      if (e.estallarEn <= 0) matarEnte(e);
    }
  }

  function terminar(motivo) {
    E.fase = 'final';
    E.finalT = 0;
    E.finalMotivo = motivo;
    E.dedo.activo = false;
    if (motivo === 'nucleo') {
      explosion(0, 0, '#9FF4FF', 40, 3);
      temblor = 0.8;
    }
  }

  // ------------------------------------------------------------------
  // Las cartas
  // ------------------------------------------------------------------
  var CARTAS = [
    { id: 'fiebre', rareza: TX.comun, colorRareza: COL.comun, nombre: TX.fiebre, familia: TX.ofensiva, colorFamilia: COL.ofensiva,
      valor: '50%', efecto: TX.fiebreEf, icono: 'fiebre' },
    { id: 'enjambre', rareza: TX.epica, colorRareza: COL.epica, nombre: TX.enjambre, familia: TX.proyectiles, colorFamilia: COL.proyectiles,
      valor: '50%', valorNuevo: '100%', efecto: TX.enjambreEf, icono: 'enjambre', destacada: true },
    { id: 'chispa', rareza: TX.rara, colorRareza: COL.rara, nombre: TX.chispa, familia: TX.ofensiva, colorFamilia: COL.ofensiva,
      valor: '10%', efecto: TX.chispaEf, icono: 'chispa' }
  ];

  function abrirCartas() {
    E.cartaPedida = true;
    E.fase = 'carta';
    E.carta = { t: 0, elegida: -1, tElegida: 0, manoT: 0 };
    E.dedo.activo = false;
    E.dedo.humano = false;
    sonar('oleada');
  }

  // Dónde va cada carta (en unidades de 1080x1920, como la captura del juego).
  function rectDeCarta(i) {
    var r = i === 1 ? { x: 382, y: 470, w: 316, h: 760 } : { x: i === 0 ? 70 : 730, y: 548, w: 280, h: 674 };
    return { x: OX + r.x * S, y: (H - 1920 * S) / 2 + r.y * S, w: r.w * S, h: r.h * S };
  }

  function elegirCarta(i) {
    var c = E.carta;
    if (!c || c.elegida >= 0) return;
    c.elegida = i; c.tElegida = 0;
    sonar('carta');
    vibrar(25);
    var r = rectDeCarta(i), col = CARTAS[i].colorRareza;
    for (var k = 0; k < 46; k++) { // fuegos artificiales del color de la rareza
      var a = azar() * TAU, v = entre(250, 900) * S;
      E.particulasUI.push({ x: r.x + r.w / 2, y: r.y + r.h * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300 * S,
                            vida: entre(0.5, 1), max: 1, color: k % 3 ? col : '#FFFFFF', tam: entre(8, 16) * S });
    }
  }

  function actualizarCarta(dtReal) {
    var c = E.carta;
    c.t += dtReal;
    if (c.elegida < 0) {
      // Nadie tocó en 3 s: la mano va a la carta destacada y la toca.
      if (E.sinTocar > 3 || !E.tocoAlgunaVez) {
        c.manoT += dtReal;
        if (c.manoT > 3) elegirCarta(1);
      }
      return;
    }
    c.tElegida += dtReal;
    if (c.tElegida > 0.75) cerrarCartas();
  }

  function cerrarCartas() {
    var id = CARTAS[E.carta.elegida].id;
    E.cartaElegida = id;
    E.fase = 'juego';
    E.carta = null;
    // El poder se nota enseguida: la carta se aplica y el Enjambre dispara ya.
    if (id === 'enjambre') { E.proyectilesExtra = 2; E.danioMult *= 1.35; }   // +100 % de proyectiles
    if (id === 'fiebre') { E.fiebre = 1.5; E.combo = Math.max(E.combo, 2); E.danioMult *= 1.5; }
    if (id === 'chispa') { E.chispa = 0.1; E.danioMult *= 1.4; }
    E.cargaTiempo = 1.25;
    E.dedo.activo = true;
    if (!E.dedo.humano) { E.dedo.x = E.demo.x; E.dedo.y = E.demo.y; }
    disparar(); disparar();
    anillo(E.dedo.x, E.dedo.y, CARTAS[1].colorFamilia, 2.4, 0.4);
  }

  // ------------------------------------------------------------------
  // Entrada (un solo dedo maneja el campo, como en el juego)
  // ------------------------------------------------------------------
  function alApoyar(ev) {
    ev.preventDefault();
    iniciarAudio();
    E.tocoAlgunaVez = true;
    E.sinTocar = 0;
    if (E.fase === 'carta') {
      for (var i = 0; i < 3; i++) {
        var r = rectDeCarta(i);
        if (ev.clientX >= r.x && ev.clientX <= r.x + r.w && ev.clientY >= r.y && ev.clientY <= r.y + r.h) { elegirCarta(i); break; }
      }
      return;
    }
    if (E.fase !== 'juego') return;
    if (E.dedo.id !== null && E.dedo.humano) return;
    E.dedo.id = ev.pointerId;
    E.dedo.humano = true;
    E.dedo.activo = true;
    E.dedo.x = mundoX(ev.clientX); E.dedo.y = mundoY(ev.clientY);
    E.tickReloj = 0;
    try { lienzo.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
  }
  function alMover(ev) {
    if (!E.dedo.humano || ev.pointerId !== E.dedo.id) return;
    ev.preventDefault();
    E.sinTocar = 0;
    E.dedo.x = mundoX(ev.clientX); E.dedo.y = mundoY(ev.clientY);
  }
  function alSoltar(ev) {
    if (ev.pointerId !== E.dedo.id) return;
    E.dedo.id = null;
    E.dedo.activo = false;
    E.sinTocar = 0;
    // La demo arranca donde soltó el jugador (sin saltos).
    E.demo.x = E.dedo.x; E.demo.y = E.dedo.y; E.demo.vx = 0; E.demo.vy = 0;
  }
  lienzo.addEventListener('pointerdown', alApoyar);
  lienzo.addEventListener('pointermove', alMover);
  lienzo.addEventListener('pointerup', alSoltar);
  lienzo.addEventListener('pointercancel', alSoltar);
  lienzo.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ------------------------------------------------------------------
  // Actualizar
  // ------------------------------------------------------------------
  function actualizar(dtReal) {
    E.tReal += dtReal;
    E.sinTocar += dtReal;
    if (temblor > 0) {
      temblor = Math.max(0, temblor - dtReal * 1.8);
      var k = temblor * temblor * 14 * S;
      temblorX = entre(-k, k); temblorY = entre(-k, k);
    } else { temblorX = 0; temblorY = 0; }
    E.destello = Math.max(0, E.destello - dtReal * 1.6);
    E.golpeNucleo = Math.max(0, E.golpeNucleo - dtReal * 3);
    if (E.aviso) { E.aviso.t += dtReal; if (E.aviso.t > 1.5) E.aviso = null; }
    camara = lerp(camara, E.caos ? ANUNCIO.camaraCaos : JUEGO.camara, Math.min(1, dtReal * 2.2));
    PPU = H / (2 * camara);
    E.mezclaFondo = lerp(E.mezclaFondo, E.caos ? 1 : 0, Math.min(1, dtReal * 1.5));

    if (E.fase === 'carta') {
      actualizarCarta(dtReal);
      actualizarEfectos(0, dtReal);
      return;
    }
    if (E.fase === 'final') {
      E.finalT += dtReal;
      // Portfolio: si nadie tocó, la demo vuelve a empezar sola.
      if (!E.tocoAlgunaVez && E.finalT > 4) { nuevaPartida(); return; }
      // Los botones aparecen cuando el cartel ya está armado (reloj del juego).
      if (E.finalT > 0.65 && panelFinal.className) panelFinal.className = '';
      actualizarEfectos(dtReal * 0.5, dtReal);
      return;
    }

    var dt = dtReal * (E.frenesi ? 1.6 : 1); // con el Frenesí todo va más rápido
    E.t += dtReal;

    // ¿Quién maneja el campo? El jugador, o la demo si no tocó en 3 s
    // (al principio la demo juega con la mano del tutorial).
    var demoJuega = !E.dedo.humano && (E.sinTocar > 3 || !E.tocoAlgunaVez);
    if (E.dedo.humano && !E.dedo.activo) E.dedo.humano = false;
    if (demoJuega || !E.dedo.humano) actualizarDemo(dt);
    if (demoJuega) {
      E.dedo.activo = true;
      E.dedo.x = E.demo.x; E.dedo.y = E.demo.y;
    } else if (!E.dedo.humano) {
      E.dedo.activo = false;
    }
    E.mano.visible = demoJuega;
    E.mano.x = E.demo.x; E.mano.y = E.demo.y;

    guion(dtReal);
    aparecer(dt);
    actualizarEntes(dt);
    actualizarCampo(dt);
    actualizarProyectiles(dt);
    actualizarExtrasDelCaos(dt);
    actualizarLimpieza(dtReal);
    actualizarEfectos(dt, dtReal);
  }

  // ------------------------------------------------------------------
  // Dibujar
  // ------------------------------------------------------------------
  function fuente(tam) { return Math.round(tam) + 'px m6x11plus, monospace'; }

  // Texto con espacio entre letras (los títulos del juego van espaciados).
  function texto(str, x, y, tam, color, alinear, espacio) {
    ctx.font = fuente(tam);
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    var esp = (espacio || 0) * tam;
    if (tieneLetterSpacing) {
      ctx.letterSpacing = esp + 'px';
      ctx.textAlign = alinear || 'left';
      var corr = alinear === 'center' ? esp / 2 : (alinear === 'right' ? esp : 0);
      ctx.fillText(str, x + corr, y);
      ctx.letterSpacing = '0px';
    } else if (esp > 0) { // sin letterSpacing: letra por letra
      var ancho = 0, i;
      for (i = 0; i < str.length; i++) ancho += ctx.measureText(str[i]).width + esp;
      ancho -= esp;
      var x0 = alinear === 'center' ? x - ancho / 2 : (alinear === 'right' ? x - ancho : x);
      ctx.textAlign = 'left';
      for (i = 0; i < str.length; i++) { ctx.fillText(str[i], x0, y); x0 += ctx.measureText(str[i]).width + esp; }
    } else {
      ctx.textAlign = alinear || 'left';
      ctx.fillText(str, x, y);
    }
  }
  function anchoTexto(str, tam, espacio) {
    ctx.font = fuente(tam);
    var esp = (espacio || 0) * tam;
    return ctx.measureText(str).width + esp * Math.max(0, str.length - 1);
  }

  // Recuadro con esquinas pixel (la marca de la UI del juego).
  function cajaPixel(x, y, w, h, paso, relleno, borde, grosor) {
    ctx.beginPath();
    ctx.moveTo(x + paso, y); ctx.lineTo(x + w - paso, y); ctx.lineTo(x + w - paso, y + paso); ctx.lineTo(x + w, y + paso);
    ctx.lineTo(x + w, y + h - paso); ctx.lineTo(x + w - paso, y + h - paso); ctx.lineTo(x + w - paso, y + h);
    ctx.lineTo(x + paso, y + h); ctx.lineTo(x + paso, y + h - paso); ctx.lineTo(x, y + h - paso); ctx.lineTo(x, y + paso);
    ctx.lineTo(x + paso, y + paso); ctx.closePath();
    if (relleno) { ctx.fillStyle = relleno; ctx.fill(); }
    if (borde) { ctx.strokeStyle = borde; ctx.lineWidth = grosor || 2; ctx.stroke(); }
  }

  function dibujar() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!sprites) crearSprites();
    if (!fondos) crearFondos();
    ctx.imageSmoothingEnabled = true;
    // Fondo (cruza al del caos).
    ctx.globalAlpha = 1;
    if (E.mezclaFondo < 0.99) ctx.drawImage(fondos.a, 0, 0, W, H);
    if (E.mezclaFondo > 0.01) { ctx.globalAlpha = E.mezclaFondo < 0.99 ? E.mezclaFondo : 1; ctx.drawImage(fondos.b, 0, 0, W, H); ctx.globalAlpha = 1; }

    dibujarOndas();
    dibujarNucleo();
    dibujarEntes();
    dibujarCampo();
    dibujarProyectiles();
    dibujarParticulas();
    dibujarRayos();
    dibujarNumeros();
    dibujarMonedas();
    if (E.destello > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (E.destello * 0.55) + ')'; ctx.fillRect(0, 0, W, H); }
    dibujarHUD();
    if (E.tutorial && E.fase === 'juego') dibujarTutorial();
    if (E.mano.visible && E.fase === 'juego') dibujarMano(px(E.mano.x), py(E.mano.y), false, 0.92);
    if (E.fase === 'carta') dibujarCartas();
    dibujarParticulasUI();
    if (E.fase === 'final') dibujarFinal();
  }

  function dibujarNucleo() {
    var s = sprites.nucleo, esc = PPU / PPU0;
    var lat = 1 + Math.sin(E.tReal * 3) * 0.025 + E.golpeNucleo * 0.08;
    var tam = s.c.width * esc * lat;
    var muerto = E.fase === 'final' && E.finalMotivo === 'nucleo';
    if (muerto) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(s.c, px(0) - tam / 2, py(0) - tam / 2, tam, tam);
    if (E.golpeNucleo > 0) {
      var b = brillo('#FF4D5E'), tb = JUEGO.radioNucleo * 3.4 * PPU;
      ctx.globalAlpha = E.golpeNucleo * 0.8;
      ctx.drawImage(b, px(0) - tb / 2, py(0) - tb / 2, tb, tb);
      ctx.globalAlpha = 1;
    }
    // La Órbita (galaxias altas).
    if (E.caos) {
      var h = sprites.hoja, th = h.c.width * esc;
      for (var i = 0; i < 5; i++) {
        var a = E.orbitaAngulo + i * TAU / 5;
        ctx.save();
        ctx.translate(px(Math.cos(a) * 2.1), py(Math.sin(a) * 2.1));
        ctx.rotate(a + Math.PI / 2);
        ctx.drawImage(h.c, -th / 2, -th / 2, th, th);
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarEntes() {
    var esc = PPU / PPU0;
    for (var i = 0; i < E.entes.length; i++) {
      var e = E.entes[i];
      var s = sprites.entes[e.tipo];
      var tam = s.c.width * esc * (0.4 + 0.6 * e.nacer);
      var x = px(e.x), y = py(e.y);
      if (x < -tam || x > W + tam || y < -tam || y > H + tam) continue;
      var gira = e.tipo === 'errante' || e.tipo === 'fisura';
      if (gira) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(e.ang);
        var estiron = e.dash > 0 ? 1.15 : 1;
        ctx.drawImage(s.c, -tam * estiron / 2, -tam / 2, tam * estiron, tam);
        ctx.restore();
      } else {
        ctx.drawImage(s.c, x - tam / 2, y - tam / 2, tam, tam);
      }
      // Errante: titila antes de cada sprint (el aviso del dash).
      var titila = e.d.dash && e.dash <= 0 && e.dashReloj < 0.24 && e.dashReloj > 0 ? 1 - Math.abs(e.dashReloj - 0.12) / 0.12 : 0;
      var blanco = Math.max(e.golpe * 0.35, titila * 0.9);
      if (blanco > 0.02) {
        var b = brillo('#FFFFFF'), tb = tam * 0.7;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = blanco;
        ctx.drawImage(b, x - tb / 2, y - tb / 2, tb, tb);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      // Colapso: el anillo del escudo (entero, agrietado o casi roto).
      if (e.escudoMax > 0 && (e.escudo > 0 || e.estallido > 0)) {
        var D = 0.8 * e.d.escala * PPU * (0.4 + 0.6 * e.nacer);
        var parte = e.escudo / e.escudoMax;
        var radio = 0.7 * D * (e.escudo <= 0 ? 1 + (1 - e.estallido / 0.29) * 0.4 : 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = e.d.anillo;
        ctx.globalAlpha = e.escudo <= 0 ? e.estallido / 0.29 : (parte > 0.2 ? 1 : 0.55);
        ctx.lineWidth = 0.1 * D;
        ctx.beginPath();
        if (parte > 0.5 || e.escudo <= 0) ctx.arc(x, y, radio, 0, TAU);
        else for (var k = 0; k < 5; k++) { ctx.moveTo(x + radio * Math.cos(k * TAU / 5), y + radio * Math.sin(k * TAU / 5)); ctx.arc(x, y, radio, k * TAU / 5, k * TAU / 5 + TAU / 5 * 0.72); }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  function dibujarCampo() {
    var dedo = E.dedo;
    if (!dedo.activo || E.fase !== 'juego') return;
    var x = px(dedo.x), y = py(dedo.y), r = E.radioCampo * PPU;
    ctx.globalCompositeOperation = 'lighter';
    var b = brillo('#4CC9F0');
    ctx.globalAlpha = 0.35;
    ctx.drawImage(b, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(110,225,250,0.16)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(80,215,255,0.35)'; ctx.lineWidth = Math.max(3, 0.16 * PPU);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#B8F8FF'; ctx.lineWidth = Math.max(1.5, 0.05 * PPU);
    ctx.stroke();
    // Anillo de carga del Enjambre, alrededor del campo.
    if (E.carga > 0.01) {
      ctx.strokeStyle = COL.reactor; ctx.lineWidth = Math.max(2, 0.09 * PPU);
      ctx.beginPath(); ctx.arc(x, y, r + 0.24 * PPU, -Math.PI / 2, -Math.PI / 2 + TAU * E.carga); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarProyectiles() {
    if (!E.proyectiles.length) return;
    ctx.globalCompositeOperation = 'lighter';
    var t = Math.max(2, 0.13 * PPU);
    for (var i = 0; i < E.proyectiles.length; i++) {
      var p = E.proyectiles[i];
      for (var k = 2; k < p.rastro.length; k += 2) { // rastro de cuadraditos
        ctx.fillStyle = 'rgba(76,201,240,' + (0.55 - k * 0.05) + ')';
        var tt = t * (1 - k * 0.07);
        ctx.fillRect(px(p.rastro[k]) - tt / 2, py(p.rastro[k + 1]) - tt / 2, tt, tt);
      }
      ctx.save(); ctx.translate(px(p.x), py(p.y)); ctx.rotate(p.ang);
      ctx.fillStyle = '#4CC9F0'; ctx.fillRect(-t * 1.6, -t * 0.9, t * 3.2, t * 1.8);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-t, -t * 0.45, t * 2.2, t * 0.9);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarParticulas() {
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < E.particulas.length; i++) {
      var p = E.particulas[i], k = p.vida / p.max, x = px(p.x), y = py(p.y);
      if (p.tipo === 0) {
        var s = Math.max(2, p.tam * PPU);
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      } else if (p.tipo === 1) {
        var se = p.tam * PPU * (0.7 + 0.3 * k);
        ctx.globalAlpha = Math.min(1, k * 1.4);
        ctx.drawImage(estrella(p.color), x - se, y - se, se * 2, se * 2);
      } else {
        var sb = p.tam * PPU * 2.4 * (1.4 - k * 0.4);
        ctx.globalAlpha = k;
        ctx.drawImage(brillo(p.color), x - sb, y - sb, sb * 2, sb * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarOndas() {
    if (!E.ondas.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < E.ondas.length; i++) {
      var o = E.ondas[i], k = 1 - o.vida / o.max;
      var r = o.radio * PPU * (0.25 + 0.75 * Math.sqrt(k));
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = o.color; ctx.lineWidth = Math.max(2, 0.14 * PPU * (1 - k * 0.6));
      ctx.beginPath(); ctx.arc(px(o.x), py(o.y), r, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarRayos() {
    if (!E.rayos.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < E.rayos.length; i++) {
      var r = E.rayos[i];
      ctx.globalAlpha = r.vida / 0.16;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (var k = 0; k < r.p.length; k += 2) { if (k === 0) ctx.moveTo(px(r.p[k]), py(r.p[k + 1])); else ctx.lineTo(px(r.p[k]), py(r.p[k + 1])); }
      ctx.strokeStyle = 'rgba(120,160,255,0.6)'; ctx.lineWidth = Math.max(4, 0.2 * PPU); ctx.stroke();
      ctx.strokeStyle = '#EAF0FF'; ctx.lineWidth = Math.max(1.5, 0.06 * PPU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function dibujarNumeros() {
    var tam = Math.max(12, 30 * S * 1.25);
    for (var i = 0; i < E.numeros.length; i++) {
      var n = E.numeros[i];
      ctx.globalAlpha = Math.min(1, n.vida * 2.5);
      texto(n.texto, px(n.x) + 1.5, py(n.y) + 1.5, tam, 'rgba(7,6,13,0.8)', 'center');
      texto(n.texto, px(n.x), py(n.y), tam, '#FFFFFF', 'center');
    }
    ctx.globalAlpha = 1;
  }

  function dibujarMonedaIcono(x, y, lado) {
    ctx.fillStyle = '#B8860B'; ctx.fillRect(x - lado / 2, y - lado / 2 + lado * 0.12, lado, lado * 0.88);
    ctx.fillStyle = COL.monedas; ctx.fillRect(x - lado / 2, y - lado / 2, lado, lado * 0.88);
    if (lado > 14) texto('$', x + lado * 0.03, y - lado * 0.02, lado * 0.8, '#7A4A00', 'center');
  }

  function dibujarMonedas() {
    var destinoX = OX + 46 * S, destinoY = 280 * S, lado = Math.max(5, 0.24 * PPU);
    for (var i = 0; i < E.monedas.length; i++) {
      var m = E.monedas[i], x, y;
      if (!m.volando) { x = px(m.x); y = py(m.y); }
      else {
        var k = suave(m.t / 0.45);
        x = lerp(m.sx, destinoX, k); y = lerp(m.sy, destinoY, k) - Math.sin(k * Math.PI) * 60 * S;
      }
      ctx.fillStyle = '#B8860B'; ctx.fillRect(x - lado / 2, y - lado / 2 + 2, lado, lado);
      ctx.fillStyle = COL.monedas; ctx.fillRect(x - lado / 2, y - lado / 2, lado, lado);
    }
  }

  // Corazón pixel de la barra de vida.
  var CORAZON = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  function dibujarBitmap(mapa, x, y, p, colores) {
    for (var f = 0; f < mapa.length; f++) {
      for (var c = 0; c < mapa[f].length; c++) {
        var ch = mapa[f][c];
        if (colores[ch]) { ctx.fillStyle = colores[ch]; ctx.fillRect(Math.round(x + c * p), Math.round(y + f * p), Math.ceil(p), Math.ceil(p)); }
      }
    }
  }

  function dibujarHUD() {
    var cx = W / 2, t = E.tReal;
    // Título: galaxia y oleada.
    texto(fmt(TX.hudGalaxia, E.galaxiaMostrada, E.oleada, E.oleadas), cx, 70 * S, 40 * S, COL.texto, 'center', 0.22);
    // Rombos de las oleadas (hecho, actual, que falta, jefe).
    for (var i = 0; i < 5; i++) {
      var x = cx + (i - 2) * 56 * S, y = 122 * S, r = 15 * S;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      var ol = i + 1;
      if (ol < E.oleada) { ctx.fillStyle = COL.reactor; ctx.fill(); }
      else if (ol === E.oleada) {
        ctx.strokeStyle = ol === 5 ? COL.jefe : COL.reactor; ctx.lineWidth = 3 * S; ctx.stroke();
        ctx.fillStyle = ol === 5 ? COL.jefe : COL.reactor;
        var rr = r * (0.35 + 0.08 * Math.sin(t * 6));
        ctx.beginPath(); ctx.moveTo(x, y - rr); ctx.lineTo(x + rr, y); ctx.lineTo(x, y + rr); ctx.lineTo(x - rr, y); ctx.closePath(); ctx.fill();
      } else { ctx.strokeStyle = ol === 5 ? COL.jefe : '#6D6A8A'; ctx.lineWidth = 3 * S; ctx.stroke(); }
    }
    // Barra de vida del núcleo: corazón + 20 tramos + número.
    var yb = 198 * S, x0 = OX + 88 * S, x1 = OX + 818 * S, tramos = 20, gap = 5 * S;
    var ancho = (x1 - x0 - gap * (tramos - 1)) / tramos, alto = 38 * S;
    dibujarBitmap(CORAZON, OX + 26 * S, yb - 18 * S, 6 * S, { X: COL.vida });
    var llenos = Math.ceil(E.vida / E.vidaMax * tramos);
    for (var k = 0; k < tramos; k++) {
      ctx.fillStyle = k < llenos ? (E.golpeNucleo > 0.3 && k === llenos - 1 ? '#FFFFFF' : COL.vida) : '#17301F';
      ctx.fillRect(x0 + k * (ancho + gap), yb - alto / 2, ancho, alto);
    }
    var mult = E.multMostrar * 1;
    texto(formatear(E.vida * mult) + '/' + formatear(E.vidaMax * mult), OX + 838 * S, yb, 30 * S, COL.vida, 'left', 0.08);
    // Monedas y combo.
    dibujarMonedaIcono(OX + 46 * S, 280 * S, 38 * S);
    texto(formatear(E.monedasMostradas), OX + 82 * S, 282 * S, 38 * S, COL.texto, 'left', 0.12);
    var tc = 38 * S * (1 + (E.combo > 1.5 ? 0.04 * Math.sin(t * 12) : 0));
    texto(fmt(TX.combo, E.combo.toFixed(2)), cx, 282 * S, tc, E.combo >= JUEGO.comboMaximo ? '#FFE37A' : COL.combo, 'center', 0.15);
    // Recuadro del Frenesí (se prende en las galaxias altas).
    var bx = OX + 950 * S, by = 42 * S, bl = 96 * S;
    cajaPixel(bx, by, bl, bl, 6 * S, COL.boton2, COL.borde2, 3 * S);
    ctx.fillStyle = E.frenesi ? COL.frenesi : conAlfa(COL.frenesi, 0.35);
    var fy = by + bl / 2, fx = bx + bl / 2, ft = 14 * S;
    ctx.beginPath(); ctx.moveTo(fx - ft * 1.4, fy - ft); ctx.lineTo(fx - ft * 0.1, fy); ctx.lineTo(fx - ft * 1.4, fy + ft); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - ft * 0.1, fy - ft); ctx.lineTo(fx + ft * 1.2, fy); ctx.lineTo(fx - ft * 0.1, fy + ft); ctx.closePath(); ctx.fill();
    if (E.frenesi) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 8);
      ctx.drawImage(brillo(COL.frenesi), bx - bl * 0.2, by - bl * 0.2, bl * 1.4, bl * 1.4);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // Aviso del centro (oleada, horda, galaxia superada).
    if (E.aviso && E.fase === 'juego') {
      var a = E.aviso.t, alfa = a < 0.15 ? a / 0.15 : (a > 1.1 ? Math.max(0, 1 - (a - 1.1) / 0.4) : 1);
      var esc = 1 + Math.max(0, 0.25 - a) * 1.2;
      ctx.globalAlpha = alfa;
      texto(E.aviso.texto, cx + 3 * S, H * 0.3 + 3 * S, 72 * S * esc, 'rgba(7,6,13,0.85)', 'center', 0.2);
      texto(E.aviso.texto, cx, H * 0.3, 72 * S * esc, E.aviso.color, 'center', 0.2);
      ctx.globalAlpha = 1;
    }
  }

  // La mano pixel del tutorial (blanca con contorno oscuro; punta del dedo arriba).
  var MANO = [
    '....XX.......',
    '...XWWX......',
    '...XWWX......',
    '...XWWX......',
    '...XWWXXXX...',
    '...XWWXWWXXX.',
    'XXXXWWWWWXWWX',
    'XWWXWWWWWWWWX',
    'XWWWWWWWWWWWX',
    '.XWWWWWWWWWWX',
    '.XWWWWWWWWWWX',
    '..XWWWWWWWWX.',
    '..XWWWWWWWWX.',
    '...XWWWWWWX..',
    '...XXXXXXXX..'
  ];
  function dibujarMano(x, y, tocando, alfa) {
    var p = Math.max(4, Math.round(10 * S));
    var baja = tocando ? p * 0.8 : 0;
    ctx.globalAlpha = alfa;
    dibujarBitmap(MANO, x - 4.5 * p, y + baja, p, { X: '#07060D', W: '#FFFFFF' });
    ctx.globalAlpha = 1;
  }

  function dibujarTutorial() {
    var a = E.t < 0.25 ? E.t / 0.25 : (E.t > 2.2 ? Math.max(0, 1 - (E.t - 2.2) / 0.4) : 1);
    ctx.globalAlpha = a;
    var y = H * 0.76, tam = 46 * S, w = anchoTexto(TX.arrastrar, tam, 0.12) + 70 * S;
    w = Math.min(w, W * 0.94);
    var tamReal = tam * Math.min(1, (W * 0.94 - 70 * S) / (anchoTexto(TX.arrastrar, tam, 0.12)));
    cajaPixel(W / 2 - w / 2, y - 48 * S, w, 96 * S, 8 * S, 'rgba(14,13,24,0.92)', COL.reactor, 3 * S);
    texto(TX.arrastrar, W / 2, y + 2 * S, tamReal, COL.texto, 'center', 0.12);
    ctx.globalAlpha = 1;
  }

  // ---------- la pantalla de cartas ----------
  function dibujarIcono(tipo, cx, cy, s, color) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    if (tipo === 'chispa') { // rayo
      ctx.beginPath();
      ctx.moveTo(-0.15 * s, -0.5 * s); ctx.lineTo(0.3 * s, -0.5 * s); ctx.lineTo(0.05 * s, -0.08 * s); ctx.lineTo(0.32 * s, -0.08 * s);
      ctx.lineTo(-0.22 * s, 0.55 * s); ctx.lineTo(-0.02 * s, 0.06 * s); ctx.lineTo(-0.3 * s, 0.06 * s); ctx.closePath(); ctx.fill();
    } else if (tipo === 'fiebre') { // termómetro con sol
      ctx.lineWidth = 0.09 * s;
      ctx.beginPath(); ctx.arc(-0.12 * s, 0.3 * s, 0.17 * s, 0, TAU); ctx.fill();
      ctx.fillRect(-0.19 * s, -0.48 * s, 0.14 * s, 0.7 * s);
      ctx.beginPath(); ctx.arc(0.2 * s, -0.05 * s, 0.2 * s, -Math.PI / 2, Math.PI / 2); ctx.fill();
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + k * Math.PI / 4;
        ctx.fillRect(0.2 * s + Math.cos(a) * 0.3 * s - 0.04 * s, -0.05 * s + Math.sin(a) * 0.3 * s - 0.04 * s, 0.08 * s, 0.08 * s);
      }
    } else { // enjambre: tres proyectiles con estela
      for (var j = 0; j < 3; j++) {
        var yy = (j - 1) * 0.3 * s, xx = (j === 1 ? 0.12 : -0.05) * s;
        ctx.fillRect(xx - 0.12 * s, yy - 0.06 * s, 0.34 * s, 0.12 * s);
        ctx.globalAlpha = 0.5; ctx.fillRect(xx - 0.36 * s, yy - 0.04 * s, 0.18 * s, 0.08 * s);
        ctx.globalAlpha = 0.25; ctx.fillRect(xx - 0.55 * s, yy - 0.03 * s, 0.14 * s, 0.06 * s);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  function envolverTexto(str, ancho, tam) {
    var palabras = str.split(' '), lineas = [], actual = '';
    ctx.font = fuente(tam);
    for (var i = 0; i < palabras.length; i++) {
      var prueba = actual ? actual + ' ' + palabras[i] : palabras[i];
      if (ctx.measureText(prueba).width > ancho && actual) { lineas.push(actual); actual = palabras[i]; } else actual = prueba;
    }
    if (actual) lineas.push(actual);
    return lineas;
  }

  function dibujarFlecha(x, y, largo, alto, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y - alto * 0.14, largo * 0.65, alto * 0.28);
    ctx.beginPath(); ctx.moveTo(x + largo * 0.55, y - alto * 0.5); ctx.lineTo(x + largo, y); ctx.lineTo(x + largo * 0.55, y + alto * 0.5); ctx.closePath(); ctx.fill();
  }

  function dibujarCartas() {
    var c = E.carta, t = c.t, oy = (H - 1920 * S) / 2;
    ctx.fillStyle = 'rgba(7,6,13,' + (0.9 * Math.min(1, t / 0.2)) + ')';
    ctx.fillRect(0, 0, W, H);
    var aT = Math.min(1, t / 0.25);
    ctx.globalAlpha = aT;
    texto(TX.cartasTitulo, W / 2, oy + 290 * S, 60 * S, '#FFFFFF', 'center', 0.3);
    texto(TX.cartasSub, W / 2, oy + 368 * S, 36 * S, COL.texto2, 'center', 0.02);
    ctx.globalAlpha = 1;
    for (var i = 0; i < 3; i++) {
      var cd = CARTAS[i], r = rectDeCarta(i);
      var entra = suave((t - 0.08 * i) / 0.3);
      if (entra <= 0) continue;
      var esc = 1, levanta = (1 - entra) * 120 * S;
      if (cd.destacada && c.elegida < 0) esc = 1 + 0.025 * Math.sin(t * 5);
      if (c.elegida === i) esc = 1 + 0.1 * Math.sin(Math.min(1, c.tElegida / 0.3) * Math.PI) + 0.03;
      var otra = c.elegida >= 0 && c.elegida !== i;
      ctx.save();
      ctx.globalAlpha = entra * (otra ? Math.max(0.25, 1 - c.tElegida * 2) : 1);
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + levanta);
      ctx.scale(esc, esc);
      var x = -r.w / 2, y = -r.h / 2, w = r.w, h = r.h, k = r.w / (i === 1 ? 316 * S : 280 * S);
      // Brillo de la carta destacada (Épica) o de la elegida.
      if ((cd.destacada && c.elegida < 0) || c.elegida === i) {
        ctx.globalCompositeOperation = 'lighter';
        var bAlfa = ctx.globalAlpha;
        ctx.globalAlpha = bAlfa * (0.55 + 0.2 * Math.sin(t * 5));
        ctx.drawImage(brillo(cd.colorRareza), x - w * 0.4, y - h * 0.06, w * 1.8, h * 1.12);
        ctx.globalAlpha = bAlfa;
        ctx.globalCompositeOperation = 'source-over';
      }
      cajaPixel(x, y, w, h, 12 * S, COL.panel, cd.colorRareza, 7 * S);
      texto(cd.rareza, 0, y + 58 * S, 30 * S, cd.colorRareza, 'center', 0.3);
      // Rombo con el ícono de la familia.
      var iy = y + (i === 1 ? 208 : 182) * S, rr = (i === 1 ? 108 : 96) * S;
      ctx.beginPath(); ctx.moveTo(0, iy - rr); ctx.lineTo(rr, iy); ctx.lineTo(0, iy + rr); ctx.lineTo(-rr, iy); ctx.closePath();
      ctx.fillStyle = '#13121F'; ctx.fill();
      ctx.strokeStyle = cd.colorFamilia; ctx.lineWidth = 5 * S; ctx.stroke();
      dibujarIcono(cd.icono, 0, iy, rr * 0.9, cd.colorFamilia);
      var ny = iy + rr + 52 * S;
      var tn = 36 * S;
      var an = anchoTexto(cd.nombre, tn, 0.18);
      if (an > w * 0.9) tn *= w * 0.9 / an;
      texto(cd.nombre, 0, ny, tn, COL.texto, 'center', 0.18);
      // El número grande; en la destacada, el salto "50% -> 100%".
      var vy = ny + 74 * S;
      if (cd.valorNuevo) {
        var tv = 54 * S, wa = anchoTexto(cd.valor, tv * 0.7, 0), wb = anchoTexto(cd.valorNuevo, tv, 0), fl = 42 * S, sep = 12 * S;
        var total = wa + sep + fl + sep + wb;
        if (total > w * 0.92) { var f = w * 0.92 / total; tv *= f; wa *= f; wb *= f; fl *= f; sep *= f; total *= f; }
        var x0 = -total / 2;
        texto(cd.valor, x0, vy, tv * 0.7, conAlfa(cd.colorFamilia, 0.75), 'left', 0);
        dibujarFlecha(x0 + wa + sep, vy, fl, tv * 0.55, '#FFFFFF');
        var pulso = 1 + 0.06 * Math.sin(t * 7);
        texto(cd.valorNuevo, x0 + wa + sep + fl + sep + wb / 2, vy, tv * pulso, cd.colorFamilia, 'center', 0);
      } else {
        texto(cd.valor, 0, vy, 54 * S, cd.colorFamilia, 'center', 0.05);
      }
      var lineas = envolverTexto(cd.efecto, w * 0.86, 34 * S);
      for (var l = 0; l < lineas.length; l++) texto(lineas[l], 0, vy + 78 * S + l * 46 * S, 34 * S, COL.texto, 'center', 0);
      texto(cd.familia, 0, y + h - 46 * S, 28 * S, cd.colorFamilia, 'center', 0.3);
      ctx.restore();
    }
    // La mano va a la carta destacada si nadie toca.
    if (c.elegida < 0 && c.manoT > 0.6) {
      var rd = rectDeCarta(1), u = suave((c.manoT - 0.6) / 0.9);
      var hx = lerp(W * 0.62, rd.x + rd.w * 0.62, u), hy = lerp(H * 0.95, rd.y + rd.h * 0.86, u);
      var toca = c.manoT > 2.2 && (c.manoT % 0.8) < 0.25;
      if (toca) {
        ctx.strokeStyle = conAlfa(COL.reactor, 0.8); ctx.lineWidth = 4 * S;
        ctx.beginPath(); ctx.arc(hx, hy, (20 + (c.manoT % 0.8) * 160) * S, 0, TAU); ctx.stroke();
      }
      dibujarMano(hx, hy, toca, 1);
    }
  }

  function dibujarParticulasUI() {
    if (!E.particulasUI.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < E.particulasUI.length; i++) {
      var q = E.particulasUI[i];
      ctx.globalAlpha = Math.min(1, q.vida * 2);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - q.tam / 2, q.y - q.tam / 2, q.tam, q.tam);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- el cartel final ----------
  // El Ente (el ícono de NOCTIS) con la misma cuenta que generar_splash.py.
  var spriteEnte = null;
  function crearEnte64(ojosAbiertos) {
    var N = 64, C = N / 2, rEnte = 14;
    var c = nuevoLienzo(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    for (var yy = 0; yy < N; yy++) {
      for (var xx = 0; xx < N; xx++) {
        var x = xx + 0.5, y = yy + 0.5, i = (yy * N + xx) * 4;
        var a = Math.atan2(y - C, x - C), dE = Math.hypot(x - C, (y - C - 1) * 1.05);
        var r = rEnte + 1.4 * Math.sin(5 * a) * (y > C + 3 ? 1 : 0);
        var dd = Math.hypot(x - C, y - C - 1);
        // Brillo cian en escalones (pixel).
        var gl = Math.floor(Math.exp(-Math.pow(Math.max(dd - (rEnte - 1), 0), 2) / (2 * 4.5 * 4.5)) * 0.9 * 6) / 6;
        if (gl > 0) { d[i] = 76; d[i + 1] = 201; d[i + 2] = 240; d[i + 3] = Math.round(gl * 0.85 * 255); }
        if (dE < r) { d[i] = 5; d[i + 1] = 4; d[i + 2] = 10; d[i + 3] = 255; }
        if (Math.abs(dE - r) < 0.8) { d[i] = 68; d[i + 1] = 181; d[i + 2] = 216; d[i + 3] = 255; }
        for (var o = 0; o < 2; o++) { // los ojos
          var ex = o === 0 ? C - 5.5 : C + 5.5;
          var arriba = ojosAbiertos ? C - 3.5 : C - 1.6;
          if (x > ex - 2.6 && x < ex + 2.6 && y > arriba && y < C - 0.5) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255; }
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function dibujarFinal() {
    var t = E.finalT, a = suave(t / 0.6);
    ctx.fillStyle = 'rgba(7,6,13,' + (0.88 * a) + ')';
    ctx.fillRect(0, 0, W, H);
    if (!spriteEnte) spriteEnte = { abierto: crearEnte64(true), cerrado: crearEnte64(false) };
    var oy = (H - 1920 * S) / 2;
    ctx.globalAlpha = a;
    // El Ente: aparece, parpadea y late.
    var lado = Math.max(64, Math.round(420 * S / 32) * 32);
    var esc = 0.88 + 0.12 * suave((t - 0.2) / 0.5);
    var ojos = (t % 3.2) > 3.05 || t < 0.55 ? spriteEnte.cerrado : spriteEnte.abierto;
    ctx.imageSmoothingEnabled = false;
    var le = lado * esc;
    ctx.drawImage(ojos, W / 2 - le / 2, oy + 540 * S - le / 2 + Math.sin(t * 2) * 6 * S, le, le);
    ctx.imageSmoothingEnabled = true;
    if (E.finalMotivo === 'nucleo') texto(TX.nucleoCaido, W / 2, oy + 270 * S, 60 * S, COL.jefe, 'center', 0.25);
    // NOCTIS letra por letra.
    var letras = 'NOCTIS', tam = 150 * S, esp = 0.18;
    ctx.font = fuente(tam);
    var anchoTotal = anchoTexto(letras, tam, esp);
    var x = W / 2 - anchoTotal / 2;
    for (var i = 0; i < letras.length; i++) {
      var t0 = 0.25 + i * 0.07, u = clamp((t - t0) / 0.14, 0, 1);
      if (u > 0) {
        ctx.font = fuente(tam);
        var w = ctx.measureText(letras[i]).width;
        ctx.globalAlpha = a * u;
        ctx.shadowColor = '#4CC9F0'; ctx.shadowBlur = 24 * S;
        texto(letras[i], x, oy + 860 * S + (1 - u) * 14 * S, tam, u < 1 ? '#BFF3FF' : COL.texto, 'left', 0);
        ctx.shadowBlur = 0;
        x += w + esp * tam;
      } else {
        x += anchoTexto(letras[i], tam, 0) + esp * tam;
      }
    }
    ctx.globalAlpha = a * clamp((t - 0.8) / 0.4, 0, 1);
    var tl = 44 * S, al = anchoTexto(TX.lema, tl, 0.1);
    if (al > W * 0.92) tl *= W * 0.92 / al;
    texto(TX.lema, W / 2, oy + 1000 * S, tl, COL.texto, 'center', 0.1);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------
  // Botón del cartel final. Versión del portfolio: sin salida a la tienda.
  // ------------------------------------------------------------------
  var panelFinal = document.getElementById('final');
  var botonOtraVez = document.getElementById('otra-vez');
  botonOtraVez.textContent = TX.otraVez;
  botonOtraVez.addEventListener('click', function (ev) {
    ev.preventDefault();
    iniciarAudio();
    sonar('clic');
    nuevaPartida();
    E.tocoAlgunaVez = true;
    E.sinTocar = 99;
    E.tutorial = false;
  });

  // ------------------------------------------------------------------
  // Bucle, pausa con la pestaña oculta y arranque
  // ------------------------------------------------------------------
  var ultimo = 0, reanudar = true, pasoManual = false;
  function cuadro(ts) {
    requestAnimationFrame(cuadro);
    if (pausado || pasoManual) { reanudar = true; return; }
    if (reanudar) { ultimo = ts; reanudar = false; }
    var dt = Math.min(0.05, Math.max(0, (ts - ultimo) / 1000));
    ultimo = ts;
    actualizar(dt);
    dibujar();
  }
  document.addEventListener('visibilitychange', function () {
    pausado = document.hidden;
    if (audio) { if (pausado) audio.ctx.suspend(); else audio.ctx.resume(); }
    if (!pausado) reanudar = true;
  });
  // Portfolio: la página avisa cuándo el celular sale de la pantalla.
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || !ev.data || typeof ev.data.pausa !== 'boolean') return;
    pausado = ev.data.pausa || document.hidden;
    if (audio) { if (pausado) audio.ctx.suspend(); else audio.ctx.resume(); }
    if (!pausado) reanudar = true;
  });
  window.addEventListener('resize', medir);

  medir();
  nuevaPartida();
  // Espera la fuente (va adentro del archivo, tarda casi nada) y arranca.
  var arrancado = false;
  function arrancar() { if (arrancado) return; arrancado = true; requestAnimationFrame(cuadro); }
  try { document.fonts.load('40px m6x11plus').then(arrancar, arrancar); } catch (e) { arrancar(); }
  setTimeout(arrancar, 700);

  // Gancho para probar y grabar (no cambia nada del anuncio): avanza el
  // juego cuadro por cuadro con un paso fijo.
  window.__noctis = {
    lienzo: lienzo,
    estado: function () { return E; },
    manual: function (si) { pasoManual = !!si; },
    avanzar: function (dt) { actualizar(dt); dibujar(); },
    audio: function () { iniciarAudio(); return audio; },
    tocar: function (sx, sy) { alApoyar({ preventDefault: function () {}, clientX: sx, clientY: sy, pointerId: 77 }); },
    soltar: function () { alSoltar({ pointerId: 77 }); }
  };
})();
