{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)'), enSitio = /(^|\.)github\.io$/.test(location.hostname);
  let idioma = 'es', juego = 'noctis', visible = true;
  const tr = v => typeof v === 'string' ? v : v[idioma];

  // ---------- la consola del inicio: un juego a la vez
  const consola = $('#consola'), marco = $('#marco'), jugar = $('#jugar');
  const avisar = () => marco.contentWindow?.postMessage({ pausa: !visible }, '*');
  function poner(j) {
    juego = j; soltar(); consola.dataset.juego = j; marco.title = j === 'noctis' ? 'NOCTIS' : 'Loop Potion';
    const u = `jugables/${j}/${idioma}.html`; if (marco.getAttribute('src') !== u) marco.src = u;
    $$('[data-elige]').forEach(b => b.setAttribute('aria-pressed', b.dataset.elige === j));
  }
  // En pantallas táctiles NOCTIS usa el arrastre: hasta tocar Jugar, el dedo mueve la página
  function soltar() { consola.classList.remove('jugando'); jugar.textContent = tr(TXT.jugar); }
  jugar.addEventListener('click', () => { const si = consola.classList.toggle('jugando'); jugar.textContent = tr(si ? TXT.dejar : TXT.jugar); });
  marco.addEventListener('load', avisar);
  new IntersectionObserver(([v]) => { visible = v.isIntersecting; avisar(); if (!visible) soltar(); }, { threshold: .1 }).observe(consola);
  $$('[data-elige]').forEach(b => b.addEventListener('click', () => { poner(b.dataset.elige); if (innerWidth < 900) consola.scrollIntoView({ block: 'end', behavior: quieto.matches ? 'auto' : 'smooth' }); }));

  // ---------- los mismos dos juegos, cada uno en su sección. Loop Potion carga recién al tocar Jugar
  const minis = $$('.mini').map(caja => ({ caja, id: caja.dataset.mini, marco: caja.querySelector('iframe'), boton: caja.querySelector('button'), tapa: caja.querySelector('img'), cerca: false, visible: false }));
  const avisarMini = m => m.marco.contentWindow?.postMessage({ pausa: !m.visible }, '*');
  function cargarMini(m) { const u = `jugables/${m.id}/${idioma}.html`; if (m.marco.getAttribute('src') !== u) m.marco.src = u; }
  function pintarMini(m) {
    const jugando = m.caja.classList.contains('jugando');
    m.boton.textContent = tr(jugando ? TXT.dejar : TXT.jugar);
    if (m.tapa) { m.tapa.src = `img/looppotion/tapa-${idioma}.jpg`; m.tapa.hidden = m.boton.hidden = jugando; m.marco.hidden = !jugando; if (jugando) cargarMini(m); }
    else if (m.cerca) cargarMini(m);
  }
  minis.forEach(m => {
    m.boton.addEventListener('click', () => { m.caja.classList.toggle('jugando'); pintarMini(m); });
    m.marco.addEventListener('load', () => avisarMini(m));
    new IntersectionObserver(([v]) => { if (v.isIntersecting) { m.cerca = true; pintarMini(m); } }, { rootMargin: '500px' }).observe(m.caja);
    new IntersectionObserver(([v]) => { m.visible = v.isIntersecting; avisarMini(m); if (!m.visible && !m.tapa) { m.caja.classList.remove('jugando'); pintarMini(m); } }, { threshold: .1 }).observe(m.caja);
  });

  // ---------- textos
  function poneIdioma(l) {
    idioma = l; document.documentElement.lang = l;
    $$('[data-t]').forEach(x => { x.textContent = tr(TXT[x.dataset.t]); });
    $$('[data-alt]').forEach(x => x.setAttribute(x.tagName === 'IMG' ? 'alt' : 'aria-label', tr(ALT[x.dataset.alt])));
    $$('[data-idioma]').forEach(b => b.setAttribute('aria-pressed', b.dataset.idioma === l));
    $$('[data-cv]').forEach(a => { a.href = `https://agusvila87.github.io/Agustin_Vila_Game_Designer_CV${l === 'en' ? '_EN' : ''}.pdf`; });
    $('#lista').innerHTML = TRABAJOS.map(([e, js, rol, f]) => `<li><strong>${e}</strong><p class="js">${js.map(([id, n]) => `<a href="#${id}">${tr(n)}</a>`).join('')}</p><p>${tr(rol)}</p><span>${tr(f)}</span></li>`).join('');
    $('#datos-solar').innerHTML = DATOS_SOLAR.map(([a, b]) => `<div><dt>${tr(a)}</dt><dd>${tr(b)}</dd></div>`).join('');
    $('#jefes').innerHTML = TXT.noctisJefes.map(j => `<li>${tr(j)}</li>`).join('');
    $('#seal-fotos').innerHTML = TXT.sealFotos.map(([f, a, b]) => `<figure><img src="img/sealcoating/${f}.webp" alt="" loading="lazy"><figcaption><strong>${tr(a)}</strong> ${tr(b)}</figcaption></figure>`).join('');
    $('#primeros').innerHTML = DAVINCI.map(([n, id, tipo, baja, dice]) => `<li><a class="yt" href="https://www.youtube.com/watch?v=${id}" data-yt="${id}" target="_blank" rel="noopener" aria-label="${tr(TXT.video)}: ${n}"><img src="img/yt/${id}.jpg" alt="" loading="lazy"></a><h3>${n}</h3><p>${tr(tipo)}</p>${dice ? `<p class="dice">${tr(dice)}</p>` : ''}<a class="baja" href="${baja}" target="_blank" rel="noopener" aria-label="${tr(TXT.bajar)} ${n}">${tr(TXT.bajar)}</a></li>`).join('');
    $('#tramos').innerHTML = RECORRIDO.slice(1).map(t => `<h3>${tr(t.titulo)}</h3><ol>${t.filas.map(([c, d, q, u]) => `<li><span>${tr(c)}</span><strong>${u ? `<a href="${u}" target="_blank" rel="noopener">${d}</a>` : d}</strong><p>${tr(q)}</p></li>`).join('')}</ol>`).join('');
    $$('[data-lp]').forEach(i => { i.src = `img/looppotion/${i.dataset.lp}-${l}.webp`; });
    poner(juego); minis.forEach(pintarMini); Jefe.textos();
  }
  $$('[data-idioma]').forEach(b => b.addEventListener('click', () => {
    poneIdioma(b.dataset.idioma);
    if (enSitio) history.replaceState(null, '', `?lang=${idioma}${location.hash}`);
  }));
  // En el sitio publicado el video se ve ahí mismo; si no, abre YouTube
  $('#primeros').addEventListener('click', ev => { const y = ev.target.closest('[data-yt]'); if (y && enSitio) { ev.preventDefault(); y.outerHTML = `<iframe class="yt" src="https://www.youtube-nocookie.com/embed/${y.dataset.yt}?autoplay=1" allow="autoplay; fullscreen" title="${tr(TXT.video)}"></iframe>`; } });
  const ojo = new IntersectionObserver(vs => vs.forEach(({ target: v, isIntersecting: si }) => { if (si && !quieto.matches) v.play().catch(() => {}); else v.pause(); }), { threshold: .2 });
  $$('video').forEach(v => ojo.observe(v));
  // ?lang= manda; si no está, el idioma del navegador
  const pedido = new URLSearchParams(location.search).get('lang');
  poneIdioma(pedido === 'es' || pedido === 'en' ? pedido : /^es/i.test(navigator.language) ? 'es' : 'en');
  // Los links del CV entran directo a una sección (#davinci): se vuelve a ubicar cuando la letra y las fotos ya ocuparon su lugar
  if (location.hash.length > 1) {
    let toco = false; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, () => { toco = true; }, { once: true, passive: true }));
    const ubicar = () => { if (!toco) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); };
    addEventListener('load', () => { ubicar(); document.fonts.ready.then(ubicar); setTimeout(ubicar, 700); });
  }
}
