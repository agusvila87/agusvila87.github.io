// Reglas de la pelea (sin dibujo, para poder probarlas solas). Diseño de Agustín:
// te movés en 8 direcciones, el jefe queda quieto y pega en un cuadrado de 3x3 hacia un solo lado.
// Avisa en naranja, al turno siguiente en rojo, y al otro pega.
const Pelea = (() => {
  const LADO = 7, JEFE = { x: 3, y: 3 }, BLOQUES = [[0, 0], [6, 0], [0, 6], [6, 6]];
  const NARANJA = 0, ROJO = 1, DESCANSO = 2;
  const igual = (a, b) => a.x === b.x && a.y === b.y;
  const libre = (x, y) => x >= 0 && y >= 0 && x < LADO && y < LADO && !igual({ x, y }, JEFE) && !BLOQUES.some(b => b[0] === x && b[1] === y);
  const alLado = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;

  // El 3x3 pegado al jefe, del lado donde está el jugador
  function zona(yo) {
    const dx = yo.x - JEFE.x, dy = yo.y - JEFE.y, d = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)], marcas = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) marcas.push({ x: JEFE.x + d[0] * 2 + i, y: JEFE.y + d[1] * 2 + j });
    return marcas;
  }
  const inicio = () => ({ yo: { x: 1, y: 5 }, vida: 3, jefe: 3, marcas: [], fase: DESCANSO, golpe: [], pego: false, evento: '' });
  const puede = (e, x, y) => !!e.vida && !!e.jefe && alLado(e.yo, { x, y }) && libre(x, y);
  const alcanza = e => !!e.vida && !!e.jefe && alLado(e.yo, JEFE);

  // Un turno: moverse a (x, y), pegarle al jefe si (x, y) es el jefe, o esperar si es la propia casilla
  function actuar(e, x, y) {
    if (!e.vida || !e.jefe) return e;
    const n = { ...e, golpe: [], pego: false, evento: '' };
    if (igual({ x, y }, JEFE) && alcanza(e)) { n.jefe--; n.pego = true; n.evento = 'pegaste'; }
    else if (puede(e, x, y)) n.yo = { x, y };
    else if (!igual({ x, y }, e.yo)) return e;
    if (!n.jefe) { n.marcas = []; n.evento = 'ganaste'; return n; }
    if (e.fase === DESCANSO) { n.marcas = zona(n.yo); n.fase = NARANJA; }
    else if (e.fase === NARANJA) n.fase = ROJO;
    else {
      n.golpe = e.marcas; n.marcas = []; n.fase = DESCANSO;
      if (e.marcas.some(m => igual(m, n.yo))) { n.vida--; n.evento = n.vida ? 'te-pego' : 'perdiste'; }
      else if (!n.pego) n.evento = 'esquivaste';
    }
    return n;
  }
  return { LADO, JEFE, BLOQUES, NARANJA, ROJO, DESCANSO, libre, puede, alcanza, inicio, actuar };
})();
if (typeof module !== 'undefined') module.exports = Pelea;
