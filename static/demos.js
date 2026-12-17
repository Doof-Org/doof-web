/* DoofApp — sección Demos.
   Guarda prototipos HTML interactivos como mini-secciones propias, cada una con su vista previa,
   notas de diseño, checklist de pendientes y bloc de notas personal (localStorage).
   Vive aparte de app.js y entra sola al observar body[data-vista="demos"], igual que radio.js. */

(() => {
  'use strict';

  const CATALOGO_URL = 'static/demos/demos.json';
  const CLAVE_NOTAS = 'doof_demo_notas_';
  const CLAVE_CHECK = 'doof_demo_check_';
  const VERSION_DEMO = (() => {
    const sc = document.querySelector('script[src*="demos.js"]');
    const m = sc && sc.src.match(/[?&]v=([^&]+)/);
    return m ? m[1] : String(Date.now());
  })();
  const conVersion = (url) => `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(VERSION_DEMO)}`;

  const D = {
    activa: false,
    cargado: false,
    demos: [],
    error: '',
    busqueda: '',
    abiertaId: null,
    tabMovil: 'demo',
    guardandoTimer: 0,
  };

  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (t) => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  function leerNotaPersonal(id) {
    try { return localStorage.getItem(CLAVE_NOTAS + id) || ''; } catch { return ''; }
  }
  function guardarNotaPersonal(id, texto) {
    try { localStorage.setItem(CLAVE_NOTAS + id, texto); } catch { /* sin almacenamiento */ }
  }
  function leerChecks(id) {
    try { return JSON.parse(localStorage.getItem(CLAVE_CHECK + id) || '{}'); } catch { return {}; }
  }
  function guardarChecks(id, mapa) {
    try { localStorage.setItem(CLAVE_CHECK + id, JSON.stringify(mapa)); } catch { /* sin almacenamiento */ }
  }

  function buscarPorId(id) {
    return D.demos.find((d) => d.id === id) || null;
  }

  async function cargarCatalogo() {
    try {
      const res = await fetch(conVersion(CATALOGO_URL), { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const lista = await res.json();
      D.demos = Array.isArray(lista) ? lista : [];
      D.error = '';
      D.cargado = true;
    } catch (err) {
      D.error = 'No pude cargar el catálogo de demos (' + (err.message || 'error') + ').';
    }
    pintar();
  }

  function pintar() {
    const raiz = $('#demos-contenido');
    if (!raiz) return;

    if (D.error && !D.demos.length) {
      raiz.innerHTML = `<div class="demos-vacio">${esc(D.error)}</div>`;
      return;
    }

    const demo = D.abiertaId ? buscarPorId(D.abiertaId) : null;
    const vista = $('#vista-demos');
    if (vista) vista.classList.toggle('en-detalle', !!demo);
    if (demo) {
      pintarDetalle(raiz, demo);
    } else {
      pintarGaleria(raiz);
    }
  }

  function pintarGaleria(raiz) {
    const q = norm(D.busqueda);
    const filtradas = D.demos.filter((d) => {
      if (!q) return true;
      const texto = [d.titulo, d.subtitulo, d.estado, ...(d.etiquetas || [])].join(' ');
      return norm(texto).includes(q);
    });

    const tarjetas = filtradas.length
      ? filtradas.map((d) => {
          const checks = leerChecks(d.id);
          const totalPend = (d.pendientes || []).length;
          const hechos = Object.values(checks).filter(Boolean).length;
          const extra = totalPend ? `${hechos}/${totalPend} pendientes` : `${(d.notas || []).length} notas`;
          return `
            <button class="demo-card" type="button" data-abrir-demo="${esc(d.id)}">
              <div class="demo-card-top">
                <span class="demo-estado">${esc(d.estado || 'Demo')}</span>
                <span class="demo-fecha">${esc(d.fecha || '')}</span>
              </div>
              <h2>${esc(d.titulo)}</h2>
              <p>${esc(d.subtitulo || '')}</p>
              <div class="demo-tags">
                ${(d.etiquetas || []).map((t) => `<span class="demo-tag">${esc(t)}</span>`).join('')}
              </div>
              <div class="demo-card-pie">
                <span>${esc(extra)}</span>
                <span>Abrir mini-sección →</span>
              </div>
            </button>
          `;
        }).join('')
      : `<div class="demos-vacio">${D.cargado ? 'No hay demos que coincidan con esa búsqueda.' : 'Cargando demos…'}</div>`;

    raiz.innerHTML = `
      <header class="demos-cab">
        <div>
          <h1>Demos e ideas</h1>
          <p>Prototipos HTML interactivos guardados con sus notas y pendientes.</p>
        </div>
        <label class="demos-buscar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>
          <input id="demos-buscar-input" type="search" placeholder="Buscar demo o etiqueta" value="${esc(D.busqueda)}" autocomplete="off" spellcheck="false">
        </label>
      </header>
      <div class="demos-grid">${tarjetas}</div>
    `;

    const inp = $('#demos-buscar-input', raiz);
    if (inp) {
      inp.addEventListener('input', (e) => {
        D.busqueda = e.target.value;
        pintar();
        const nuevo = $('#demos-buscar-input', raiz);
        if (nuevo) {
          nuevo.focus();
          nuevo.setSelectionRange(nuevo.value.length, nuevo.value.length);
        }
      });
    }
  }

  function pintarDetalle(raiz, demo) {
    const checks = leerChecks(demo.id);
    const notaPersonal = leerNotaPersonal(demo.id);

    const bloqueNotas = (demo.notas || []).length
      ? `
        <section class="demo-bloque">
          <div class="demo-bloque-cab"><h3>Notas de la idea</h3></div>
          ${demo.notas.map((n) => `
            <div class="demo-nota-item">
              <h4>${esc(n.titulo)}</h4>
              <p>${esc(n.texto)}</p>
            </div>
          `).join('')}
        </section>
      `
      : '';

    const bloquePendientes = (demo.pendientes || []).length
      ? `
        <section class="demo-bloque">
          <div class="demo-bloque-cab"><h3>Pendientes / próximos pasos</h3></div>
          <ul class="demo-checklist">
            ${demo.pendientes.map((p, idx) => {
              const marcado = !!checks[idx];
              const cid = `demo-chk-${demo.id}-${idx}`;
              return `
                <li class="${marcado ? 'hecho' : ''}">
                  <input type="checkbox" id="${esc(cid)}" data-demo-check="${idx}" ${marcado ? 'checked' : ''}>
                  <label for="${esc(cid)}">${esc(p)}</label>
                </li>
              `;
            }).join('')}
          </ul>
        </section>
      `
      : '';

    raiz.innerHTML = `
      <div class="demo-detalle-barra">
        <button class="demo-volver" type="button" data-volver-demos>
          <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>
          <span>Demos</span>
        </button>
        <span class="demo-barra-titulo">${esc(demo.titulo)}</span>
        <div class="demo-detalle-acciones">
          <button class="demo-accion" type="button" data-recargar-iframe title="Recargar demo" aria-label="Recargar demo">
            <svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>
            <span class="demo-accion-txt">Recargar</span>
          </button>
          <button class="demo-accion demo-solo-pc" type="button" data-pantalla-completa title="Pantalla completa" aria-label="Pantalla completa">
            <svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
            <span class="demo-accion-txt">Pantalla completa</span>
          </button>
          <a class="demo-accion primario" href="${esc(conVersion(demo.archivo))}" target="_blank" rel="noopener" title="Abrir en pestaña nueva">
            <svg viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>
            <span class="demo-accion-txt">Abrir</span>
          </a>
        </div>
      </div>

      <div class="demo-tabs" role="tablist">
        <button class="demo-tab ${D.tabMovil === 'demo' ? 'activa' : ''}" type="button" data-demo-tab="demo">Demo</button>
        <button class="demo-tab ${D.tabMovil === 'notas' ? 'activa' : ''}" type="button" data-demo-tab="notas">Notas e ideas</button>
      </div>

      <div class="demo-encabezado" data-tab-movil="${esc(D.tabMovil)}">
        <div class="demo-card-top" style="margin-bottom:6px; justify-content:flex-start;">
          <span class="demo-estado">${esc(demo.estado || 'Demo')}</span>
          <span class="demo-fecha">${esc(demo.fecha || '')}</span>
        </div>
        <h1>${esc(demo.titulo)}</h1>
        <p>${esc(demo.subtitulo || '')}</p>
        <div class="demo-tags">
          ${(demo.etiquetas || []).map((t) => `<span class="demo-tag">${esc(t)}</span>`).join('')}
        </div>
      </div>

      <div class="demo-layout" data-tab="${esc(D.tabMovil)}">
        <div class="demo-visor-caja">
          <iframe class="demo-iframe" id="demo-iframe" src="${esc(conVersion(demo.archivo))}" title="${esc(demo.titulo)}" allowfullscreen></iframe>
        </div>

        <aside class="demo-notas-col">
          ${bloqueNotas}
          ${bloquePendientes}
          <section class="demo-bloque">
            <div class="demo-bloque-cab">
              <h3>Tus apuntes</h3>
              <span class="demo-guardado" id="demo-guardado-msg"></span>
            </div>
            <textarea class="demo-bloc" id="demo-bloc-personal" placeholder="Anota ideas, cambios o links para este proyecto…">${esc(notaPersonal)}</textarea>
          </section>
        </aside>
      </div>
    `;

    const bloc = $('#demo-bloc-personal', raiz);
    const msg = $('#demo-guardado-msg', raiz);
    if (bloc) {
      bloc.addEventListener('input', () => {
        guardarNotaPersonal(demo.id, bloc.value);
        if (msg) {
          msg.textContent = 'Guardado';
          clearTimeout(D.guardandoTimer);
          D.guardandoTimer = setTimeout(() => { msg.textContent = ''; }, 1600);
        }
      });
    }
  }

  function enlazarEventos() {
    const vista = $('#vista-demos');
    if (!vista || vista.dataset.enlazado) return;
    vista.dataset.enlazado = '1';

    vista.addEventListener('click', (e) => {
      const abrir = e.target.closest('[data-abrir-demo]');
      if (abrir) {
        D.abiertaId = abrir.dataset.abrirDemo;
        D.tabMovil = 'demo';
        pintar();
        return;
      }

      if (e.target.closest('[data-volver-demos]')) {
        D.abiertaId = null;
        pintar();
        return;
      }

      const tab = e.target.closest('[data-demo-tab]');
      if (tab) {
        D.tabMovil = tab.dataset.demoTab;
        const layout = $('.demo-layout', vista);
        if (layout) layout.dataset.tab = D.tabMovil;
        const enc = $('.demo-encabezado', vista);
        if (enc) enc.dataset.tabMovil = D.tabMovil;
        vista.querySelectorAll('.demo-tab').forEach((b) => {
          b.classList.toggle('activa', b.dataset.demoTab === D.tabMovil);
        });
        return;
      }

      if (e.target.closest('[data-recargar-iframe]')) {
        const frame = $('#demo-iframe', vista);
        if (frame) frame.src = frame.src;
        return;
      }

      if (e.target.closest('[data-pantalla-completa]')) {
        const frame = $('#demo-iframe', vista);
        if (frame && frame.requestFullscreen) {
          frame.requestFullscreen().catch(() => {});
        }
        return;
      }
    });

    vista.addEventListener('change', (e) => {
      const chk = e.target.closest('[data-demo-check]');
      if (!chk || !D.abiertaId) return;
      const idx = chk.dataset.demoCheck;
      const mapa = leerChecks(D.abiertaId);
      mapa[idx] = chk.checked;
      guardarChecks(D.abiertaId, mapa);
      const li = chk.closest('li');
      if (li) li.classList.toggle('hecho', chk.checked);
    });
  }

  function entrar() {
    enlazarEventos();
    D.activa = true;
    if (!D.cargado) cargarCatalogo();
    else pintar();
  }

  function salir() {
    D.activa = false;
  }

  new MutationObserver(() => {
    const ahora = document.body.dataset.vista === 'demos';
    if (ahora && !D.activa) entrar();
    else if (!ahora && D.activa) salir();
  }).observe(document.body, { attributes: true, attributeFilter: ['data-vista'] });

  window.DoofDemos = { entrar, salir, recargar: cargarCatalogo };
  if (document.body.dataset.vista === 'demos') entrar();
})();
