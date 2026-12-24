// Dibujo y controles de la pelea. Las reglas están en pelea.js
const Jefe = (() => {
  const $ = s => document.querySelector(s), svg = $('#tablero');
  const T = {
    es: { turno: 'Lo verde es hasta donde llegás', naranja: 'Naranja: va a pegar ahí', rojo: 'Rojo: ahora pega, salí', cerca: 'Estás al lado: pegale', esquivaste: 'Bien leído', 'te-pego': 'Eso avisó dos turnos antes', pegaste: 'Le diste',
          ganaste: 'El piso te contó las reglas. De eso se trata mi trabajo', perdiste: 'Mirá el piso antes de moverte', otra: 'Jugar de nuevo', pegar: 'Pegale',
          tablero: 'Pelea por turnos. Movete con las flechas, en diagonal con Q, E, Z y C, y esperá con la barra espaciadora' },
    en: { turno: 'Green is how far you can go', naranja: 'Orange: it will hit there', rojo: 'Red: it hits now, get out', cerca: 'You’re next to it: hit it', esquivaste: 'Good read', 'te-pego': 'That was telegraphed two turns earlier', pegaste: 'You hit it',
          ganaste: 'The floor told you the rules. That is what I do', perdiste: 'Read the floor before you move', otra: 'Play again', pegar: 'Hit it',
          tablero: 'Turn-based fight. Move with the arrow keys, diagonally with Q, E, Z and C, and wait with the space bar' }
  };
  let e = Pelea.inicio();

  // Vista isométrica: 1 casilla = 96 x 52
  const px = (x, y) => [380 + (x - y) * 52, 112 + (x + y) * 29];
  const pts = a => a.map(p => p.join()).join(' ');
  const rombo = (x, y, h = 0) => { const [a, b] = px(x, y); return [[a, b - 29 - h], [a + 52, b - h], [a, b + 29 - h], [a - 52, b - h]]; };
  function cubo(x, y, h, c) {
    const [n, o, s, w] = rombo(x, y, h), b = p => [p[0], p[1] + h];
    return `<g pointer-events="none"><polygon points="${pts([w, s, b(s), b(w)])}" fill="${c[1]}"/><polygon points="${pts([s, o, b(o), b(s)])}" fill="${c[2]}"/><polygon points="${pts([n, o, s, w])}" fill="${c[0]}"/></g>`;
  }
  // Cápsula, como las de un prototipo de Unity
  const capsula = (r, h, c) => `<ellipse cy="3" rx="${r + 4}" ry="${(r + 4) * .5}" fill="#21152f" opacity=".25"/><path d="M${-r} ${-r * .3}V${-h + r}A${r} ${r} 0 0 1 ${r} ${-h + r}V${-r * .3}A${r} ${r * .62} 0 0 1 ${-r} ${-r * .3}Z" fill="${c[0]}"/><path d="M${r * .25} ${-h + r * .04}A${r} ${r} 0 0 1 ${r} ${-h + r}V${-r * .3}A${r} ${r * .62} 0 0 1 ${r * .25} ${r * .3}Z" fill="${c[1]}"/>`;
  const vidas = (n, y) => [0, 1, 2].map(i => `<rect x="${-22 + i * 16}" y="${y}" width="12" height="7" fill="${i < n ? '#21152f' : '#fff'}" stroke="#fff" stroke-width="1.5"/>`).join('');

  // Capas fijas; las fichas no se recrean, así se ve el movimiento
  svg.innerHTML = '<g id="base"></g><g id="piso"></g><g id="cosas"></g><g id="aviso"></g>';
  { // zócalo del nivel
    const [, , , w] = rombo(0, Pelea.LADO - 1), [, , s] = rombo(Pelea.LADO - 1, Pelea.LADO - 1), [, o] = rombo(Pelea.LADO - 1, 0), h = 22, b = p => [p[0], p[1] + h];
    $('#base').innerHTML = `<polygon points="${pts([w, s, b(s), b(w)])}" fill="#a893cb"/><polygon points="${pts([s, o, b(o), b(s)])}" fill="#8b73b3"/>`;
  }
  const objetos = Pelea.BLOQUES.map(([x, y], i) => ({ x, y, html: cubo(x, y, [58, 40, 40, 24][i], ['#a184d2', '#8262b8', '#6d4ea3']) }));
  $('#cosas').innerHTML = objetos.map(o => `<g data-z="${o.x + o.y}">${o.html}</g>`).join('') + `<g class="ficha" id="jefe" data-x="${Pelea.JEFE.x}" data-y="${Pelea.JEFE.y}"></g><g class="ficha" id="yo"></g>`;
  const cosas = $('#cosas'), yo = $('#yo'), jefe = $('#jefe');

  // Tres conos por casilla. Asoman en naranja, crecen en rojo y salen enteros al pegar.
  const COLOR = { naranja: ['#ff9d3c', '#d9730f'], rojo: ['#ff5a45', '#b3200f'], golpe: ['#ff5a45', '#b3200f'] }, ALTURA = { naranja: 13, rojo: 27, golpe: 66 };
  const cono = (x, y, r, h, c) => `<path d="M${x - r} ${y}L${x} ${y - h}L${x + r} ${y}A${r} ${r * .5} 0 0 1 ${x - r} ${y}Z" fill="${c[0]}"/><path d="M${x} ${y - h}L${x + r} ${y}A${r} ${r * .5} 0 0 1 ${x + r * .1} ${y + r * .5}Z" fill="${c[1]}"/>`;
  function conos(m, tipo) {
    const [a, b] = px(m.x, m.y), h = ALTURA[tipo], c = COLOR[tipo], agujero = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="12" ry="6" fill="#4a1a2c"/>`;
    return `<g class="conos" data-z="${m.x + m.y - .1}" transform="translate(${a} ${b})">${agujero(0, -10) + agujero(-20, 3) + agujero(18, 7)}<g class="${tipo}">${cono(0, -10, 10, h, c) + cono(-20, 3, 9, h * .8, c) + cono(18, 7, 9, h * .85, c)}</g></g>`;
  }

  function dibujar() {
    const aviso = e.fase === Pelea.NARANJA ? 'naranja' : 'rojo', alcanza = Pelea.alcanza(e);
    let piso = '';
    for (let y = 0; y < Pelea.LADO; y++) for (let x = 0; x < Pelea.LADO; x++) {
      const marcada = e.marcas.some(m => m.x === x && m.y === y), puedo = Pelea.puede(e, x, y), blanco = alcanza && x === Pelea.JEFE.x && y === Pelea.JEFE.y;
      piso += `<polygon class="casilla${marcada ? ' ' + aviso : ''}${puedo ? ' puedo' : ''}${blanco ? ' blanco' : ''}" data-x="${x}" data-y="${y}" points="${pts(rombo(x, y))}"/>`;
      if (puedo) { const [a, b] = px(x, y); piso += `<polygon class="borde" points="${pts([[a, b - 23], [a + 41, b], [a, b + 23], [a - 41, b]])}"/>`; }
    }
    $('#piso').innerHTML = piso;
    cosas.querySelectorAll('.conos').forEach(g => g.remove());
    yo.insertAdjacentHTML('beforebegin', e.marcas.map(m => conos(m, aviso)).join('') + e.golpe.map(m => conos(m, 'golpe')).join(''));

    const [ja, jb] = px(Pelea.JEFE.x, Pelea.JEFE.y), [ya, yb] = px(e.yo.x, e.yo.y);
    jefe.innerHTML = e.jefe ? `<g class="${e.pego ? 'golpeado' : ''}">${capsula(27, 88, ['#3a2751', '#26183a'])}</g>` + vidas(e.jefe, -108) : `<g transform="scale(1.15 .3)">${capsula(27, 88, ['#8672a5', '#6f5b8f'])}</g>`;
    yo.innerHTML = `<g class="${e.pego ? 'embiste' : e.evento === 'te-pego' ? 'golpeado' : ''}" style="--dx:${(ja - ya) * .5}px;--dy:${(jb - yb) * .5}px">${capsula(17, 56, e.vida ? ['#f6c62f', '#d9a514'] : ['#b9a9d2', '#9d8bbb'])}</g>` + vidas(e.vida, -74);
    // Cuando estás al lado: mira sobre el jefe y cartel. Al pegar: estallido.
    const t = T[document.documentElement.lang];
    $('#aviso').innerHTML = (alcanza ? `<g transform="translate(${ja} ${jb - 48})"><path d="M-40 -14V-28H-26M26 -28H40V-14M40 14V28H26M-26 28H-40V14" fill="none" stroke="#f6c62f" stroke-width="5"/></g><g transform="translate(${ja} ${jb - 138})"><path d="M-46 -17H46V13H9L0 23L-9 13H-46Z" fill="#f6c62f"/><text y="5" text-anchor="middle">${t.pegar}</text></g>` : '') +
      (e.pego ? `<g transform="translate(${(ja * 2 + ya) / 3} ${(jb * 2 + yb) / 3 - 40})"><path class="estallido" d="M0-38L9-13 34-22 17 0 34 22 9 13 0 38-9 13-34 22-17 0-34-22-9-13Z" fill="#fff" stroke="#f6c62f" stroke-width="5"/></g>` : '');

    const poner = (g, p) => { const [a, b] = px(p.x, p.y); g.style.transform = `translate(${a}px,${b}px)`; g.dataset.z = p.x + p.y; };
    poner(jefe, Pelea.JEFE); poner(yo, e.yo);
    // orden de atrás hacia adelante, moviendo solo lo que no es el jugador para no cortar su transición
    const orden = [...cosas.children].sort((a, b) => a.dataset.z - b.dataset.z), i = orden.indexOf(yo);
    orden.slice(0, i).forEach(g => cosas.insertBefore(g, yo)); orden.slice(i + 1).forEach(g => cosas.appendChild(g));
    textos();
  }
  function textos() {
    const t = T[document.documentElement.lang];
    $('#estado').textContent = t[e.evento] || (e.marcas.length ? t[e.fase === Pelea.ROJO ? 'rojo' : 'naranja'] : Pelea.alcanza(e) ? t.cerca : t.turno);
    const cartel = $('#aviso text'); if (cartel) cartel.textContent = t.pegar;
    $('#otra').textContent = t.otra; $('#otra').hidden = !!(e.vida && e.jefe);
    $('.pie').className = 'pie' + (!e.jefe ? ' final gano' : !e.vida ? ' final' : '');
    svg.setAttribute('aria-label', t.tablero);
  }
  const mover = (x, y) => { const n = Pelea.actuar(e, x, y); if (n !== e) { e = n; dibujar(); } };
  svg.addEventListener('pointerdown', () => svg.classList.remove('teclado'));
  svg.addEventListener('focus', () => { if (svg.matches(':focus-visible')) svg.classList.add('teclado'); });
  svg.addEventListener('click', ev => {
    svg.classList.remove('teclado');
    const c = ev.target.closest('[data-x]'); if (!c) return;
    const x = +c.dataset.x, y = +c.dataset.y, dx = Math.sign(x - e.yo.x), dy = Math.sign(y - e.yo.y);
    if ((x === Pelea.JEFE.x && y === Pelea.JEFE.y && Pelea.alcanza(e)) || (!dx && !dy)) return mover(x, y);
    // tocar lejos = un paso hacia ahí, rodeando lo que haya en el medio
    const p = [[dx, dy], [dx, 0], [0, dy]].find(d => (d[0] || d[1]) && Pelea.puede(e, e.yo.x + d[0], e.yo.y + d[1]));
    if (p) mover(e.yo.x + p[0], e.yo.y + p[1]);
  });
  const TECLAS = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1], ' ': [0, 0] };
  svg.addEventListener('keydown', ev => {
    const d = !ev.ctrlKey && !ev.metaKey && !ev.altKey && TECLAS[ev.key.toLowerCase()];
    if (d) { ev.preventDefault(); svg.classList.add('teclado'); mover(e.yo.x + d[0], e.yo.y + d[1]); }
  });
  $('#otra').addEventListener('click', () => { e = Pelea.inicio(); dibujar(); svg.focus({ preventScroll: true }); });

  dibujar();
  return { textos };
})();
