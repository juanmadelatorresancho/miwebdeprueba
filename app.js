"use strict";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurCorto = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 0 });

const campos = ["inicial", "mensual", "anios", "interes", "inflacion"];
const $ = (id) => document.getElementById(id);

/**
 * Simula mes a mes: capitalización mensual (tipo anual / 12)
 * y aportación al final de cada mes. Devuelve el año 0 y un registro por año.
 */
function calcular({ inicial, mensual, anios, interes, inflacion }) {
  const r = interes / 100 / 12;
  let saldo = inicial;
  let aportado = inicial;
  const filas = [{ anio: 0, aportado, intereses: 0, total: saldo, real: saldo, ganadoAnio: 0 }];
  for (let anio = 1; anio <= anios; anio++) {
    const previo = saldo;
    for (let m = 0; m < 12; m++) {
      saldo = saldo * (1 + r) + mensual;
      aportado += mensual;
    }
    filas.push({
      anio,
      aportado,
      intereses: saldo - aportado,
      total: saldo,
      real: saldo / Math.pow(1 + inflacion / 100, anio),
      ganadoAnio: saldo - previo - mensual * 12,
    });
  }
  return filas;
}

function leer() {
  const v = {};
  for (const c of campos) v[c] = parseFloat($(c).value);
  if (campos.some((c) => !Number.isFinite(v[c]) || v[c] < 0)) return { error: "Introduce valores numéricos válidos (no negativos)." };
  if (v.anios < 1 || v.anios > 60 || !Number.isInteger(v.anios)) return { error: "El plazo debe ser un número entero entre 1 y 60 años." };
  return { v };
}

/* ---------- Utilidades de dibujo ---------- */

function colores() {
  const css = getComputedStyle(document.documentElement);
  const g = (n) => css.getPropertyValue(n).trim();
  return { a: g("--aportado"), i: g("--intereses"), r: g("--real"), texto: g("--texto"), suave: g("--suave"), rejilla: g("--rejilla"), panel: g("--panel") };
}

/** Prepara el canvas para pantallas de alta densidad y devuelve contexto y medidas. */
function preparar(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const ancho = canvas.clientWidth, alto = canvas.clientHeight;
  canvas.width = ancho * dpr;
  canvas.height = alto * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, ancho, alto);
  ctx.font = "12px system-ui, sans-serif";
  return { ctx, ancho, alto };
}

/** Máximo "redondo" del eje y sus marcas (1, 2, 2,5 o 5 × 10^n). */
function escala(max, marcas = 4) {
  if (max <= 0) return { tope: 1, paso: 0.25 };
  const bruto = max / marcas;
  const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto);
  return { tope: paso * Math.ceil(max / paso), paso };
}

function ejeY(ctx, c, area, tope, paso) {
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let v = 0; v <= tope + 1e-9; v += paso) {
    const y = area.y + area.h - (v / tope) * area.h;
    ctx.strokeStyle = c.rejilla;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(area.x, Math.round(y) + 0.5); ctx.lineTo(area.x + area.w, Math.round(y) + 0.5); ctx.stroke();
    ctx.fillStyle = c.suave;
    ctx.fillText(tope >= 10000 ? eurCorto.format(v) : eur.format(v), area.x - 8, y);
  }
}

function conAlfa(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function mostrarTip(tip, html, x, y, contenedor) {
  tip.innerHTML = html;
  tip.classList.add("visible");
  const w = tip.offsetWidth, h = tip.offsetHeight, W = contenedor.clientWidth;
  let left = x + 14;
  if (left + w > W) left = x - w - 14;
  tip.style.transform = `translate(${Math.max(0, left)}px, ${Math.max(0, y - h / 2)}px)`;
}

const filaTip = (color, nombre, valor, linea) =>
  `<div><i class="${linea ? "sw-linea" : "sw"}" style="${linea ? `border-color:${color}` : `background:${color}`}"></i>${nombre}<b>${eur.format(valor)}</b></div>`;

/* ---------- Gráfico 1: área apilada de la evolución ---------- */

let estadoEvol = null;

function dibujarEvolucion(filas, hover = null) {
  const canvas = $("gEvolucion");
  const { ctx, ancho, alto } = preparar(canvas);
  const c = colores();
  const area = { x: 72, y: 12, w: ancho - 72 - 16, h: alto - 12 - 28 };
  const { tope, paso } = escala(Math.max(...filas.map((f) => f.total)));
  ejeY(ctx, c, area, tope, paso);

  const n = filas.length - 1;
  const X = (i) => area.x + (i / n) * area.w;
  const Y = (v) => area.y + area.h - (v / tope) * area.h;

  // Eje X: años
  ctx.fillStyle = c.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
  const corto = area.w < 500; // en pantallas estrechas, solo el número del año
  const cadaN = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(area.w / (corto ? 40 : 70)))));
  filas.forEach((f, i) => {
    const ultima = i === n;
    if (i % cadaN !== 0 && !(ultima && n % cadaN >= cadaN * 0.7)) return;
    if (i % cadaN === 0 && !ultima && n - i < cadaN * 0.7 && n % cadaN >= cadaN * 0.7) return;
    ctx.textAlign = ultima ? "right" : i === 0 ? "left" : "center";
    ctx.fillText(f.anio === 0 ? "Hoy" : corto ? f.anio : `Año ${f.anio}`, X(i), area.y + area.h + 8);
  });

  // Bandas apiladas: aportado (abajo) e intereses (encima)
  const banda = (inf, sup, color) => {
    ctx.beginPath();
    filas.forEach((f, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(i), Y(sup(f))));
    for (let i = n; i >= 0; i--) ctx.lineTo(X(i), Y(inf(filas[i])));
    ctx.closePath();
    ctx.fillStyle = conAlfa(color, 0.22);
    ctx.fill();
    ctx.beginPath();
    filas.forEach((f, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(i), Y(sup(f))));
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
  };
  banda(() => 0, (f) => Math.min(f.aportado, f.total), c.a);
  banda((f) => Math.min(f.aportado, f.total), (f) => f.total, c.i);

  // Línea del valor real
  ctx.beginPath();
  filas.forEach((f, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(i), Y(f.real)));
  ctx.strokeStyle = c.r; ctx.lineWidth = 2; ctx.stroke();

  // Etiqueta del valor final
  const fin = filas[n];
  ctx.fillStyle = c.texto; ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "right"; ctx.textBaseline = "bottom";
  ctx.fillText(eur.format(fin.total), X(n) - 4, Y(fin.total) - 6);

  const punto = (x, y, color) => {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = c.panel; ctx.stroke();
  };

  if (hover !== null) {
    const f = filas[hover], x = X(hover);
    ctx.strokeStyle = c.suave; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, area.y); ctx.lineTo(Math.round(x) + 0.5, area.y + area.h); ctx.stroke();
    punto(x, Y(Math.min(f.aportado, f.total)), c.a);
    punto(x, Y(f.total), c.i);
    punto(x, Y(f.real), c.r);
  }
  estadoEvol = { filas, X, area, c };
}

/* ---------- Gráfico 2: anillo de composición ---------- */

function dibujarDona(fin) {
  const canvas = $("gDona");
  const { ctx, ancho, alto } = preparar(canvas);
  const c = colores();
  const cx = ancho / 2, cy = alto / 2, R = Math.min(ancho, alto) / 2 - 8, grosor = R * 0.32;
  const partes = [
    { v: Math.min(fin.aportado, fin.total), color: c.a },
    { v: Math.max(fin.intereses, 0), color: c.i },
  ];
  const total = partes.reduce((s, p) => s + p.v, 0) || 1;
  let ang = -Math.PI / 2;
  ctx.lineWidth = grosor;
  partes.forEach((p) => {
    const barrido = (p.v / total) * Math.PI * 2;
    if (barrido <= 0) return;
    ctx.beginPath();
    ctx.arc(cx, cy, R - grosor / 2, ang, ang + barrido);
    ctx.strokeStyle = p.color; ctx.stroke();
    ang += barrido;
  });
  // Separaciones de 2 px en el color del panel entre segmentos
  if (partes.every((p) => p.v > 0)) {
    ctx.strokeStyle = c.panel; ctx.lineWidth = 2;
    [-Math.PI / 2, -Math.PI / 2 + (partes[0].v / total) * Math.PI * 2].forEach((a) => {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R - grosor - 1), cy + Math.sin(a) * (R - grosor - 1));
      ctx.lineTo(cx + Math.cos(a) * (R + 1), cy + Math.sin(a) * (R + 1));
      ctx.stroke();
    });
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = c.texto; ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText(eur.format(fin.total), cx, cy - 8);
  ctx.fillStyle = c.suave; ctx.font = "12px system-ui, sans-serif";
  ctx.fillText("capital final", cx, cy + 14);

  $("pAportado").textContent = pct.format(partes[0].v / total);
  $("pIntereses").textContent = pct.format(partes[1].v / total);
}

/* ---------- Gráfico 3: columnas de intereses por año ---------- */

let estadoAnual = null;

function dibujarAnual(filas, hover = null) {
  const datos = filas.slice(1);
  const canvas = $("gAnual");
  const { ctx, ancho, alto } = preparar(canvas);
  const c = colores();
  const area = { x: 64, y: 22, w: ancho - 64 - 8, h: alto - 22 - 28 };
  const { tope, paso } = escala(Math.max(...datos.map((f) => f.ganadoAnio), 1));
  ejeY(ctx, c, area, tope, paso);

  const hueco = area.w / datos.length;
  const ancho1 = Math.max(2, Math.min(36, hueco - 2));
  const radio = Math.min(4, ancho1 / 2);
  const base = area.y + area.h;
  const cadaN = Math.max(1, Math.ceil(datos.length / Math.max(2, Math.floor(area.w / 36))));

  datos.forEach((f, i) => {
    const x = area.x + i * hueco + (hueco - ancho1) / 2;
    const h = (Math.max(f.ganadoAnio, 0) / tope) * area.h;
    ctx.fillStyle = hover === null || hover === i ? c.i : conAlfa(c.i, 0.4);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, base - h, ancho1, h, [radio, radio, 0, 0]) : ctx.rect(x, base - h, ancho1, h);
    ctx.fill();
    if (f.anio % cadaN === 0 || cadaN === 1) {
      ctx.fillStyle = c.suave; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(f.anio, x + ancho1 / 2, base + 8);
    }
  });

  // Valor sobre la última columna
  const ult = datos[datos.length - 1];
  const xu = area.x + (datos.length - 1) * hueco + hueco / 2;
  ctx.fillStyle = c.texto; ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = xu > area.x + area.w - 40 ? "right" : "center"; ctx.textBaseline = "bottom";
  ctx.fillText(eur.format(ult.ganadoAnio), ctx.textAlign === "right" ? area.x + area.w : xu, base - (Math.max(ult.ganadoAnio, 0) / tope) * area.h - 4);

  estadoAnual = { datos, area, hueco };
}

/* ---------- Interacción ---------- */

function enlazarHover() {
  const cv = $("gEvolucion"), tip = $("tip");
  cv.addEventListener("mousemove", (e) => {
    if (!estadoEvol) return;
    const { filas, area, X, c } = estadoEvol;
    const r = cv.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const n = filas.length - 1;
    const i = Math.round(((mx - area.x) / area.w) * n);
    if (i < 0 || i > n) return ocultar();
    dibujarEvolucion(filas, i);
    const f = filas[i];
    mostrarTip(tip,
      `<div class="t">${f.anio === 0 ? "Hoy" : `Año ${f.anio}`}</div>` +
      filaTip(c.i, "Intereses", f.intereses) + filaTip(c.a, "Aportado", f.aportado) +
      `<div><span class="sw" style="visibility:hidden"></span>Total<b>${eur.format(f.total)}</b></div>` +
      filaTip(c.r, "Valor real", f.real, true),
      X(i), e.clientY - r.top, cv.parentElement);
  });
  const ocultar = () => { tip.classList.remove("visible"); estadoEvol && dibujarEvolucion(estadoEvol.filas); };
  cv.addEventListener("mouseleave", ocultar);

  const cv2 = $("gAnual"), tip2 = $("tip2");
  cv2.addEventListener("mousemove", (e) => {
    if (!estadoAnual) return;
    const { datos, area, hueco } = estadoAnual;
    const r = cv2.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - area.x) / hueco);
    if (i < 0 || i >= datos.length) return ocultar2();
    dibujarAnual(ultimas, i);
    const f = datos[i];
    mostrarTip(tip2, `<div class="t">Año ${f.anio}</div>` + filaTip(colores().i, "Intereses del año", f.ganadoAnio),
      area.x + i * hueco + hueco / 2, e.clientY - r.top, cv2.parentElement);
  });
  const ocultar2 = () => { tip2.classList.remove("visible"); ultimas.length && dibujarAnual(ultimas); };
  cv2.addEventListener("mouseleave", ocultar2);
}

/* ---------- Controles deslizantes ---------- */

function pintarRango(rango) {
  const p = ((rango.value - rango.min) / (rango.max - rango.min)) * 100;
  rango.style.setProperty("--p", `${p}%`);
}

function enlazarControles() {
  document.querySelectorAll('input[type="range"]').forEach((rango) => {
    const num = $(rango.dataset.para);
    rango.value = num.value;
    pintarRango(rango);
    rango.addEventListener("input", () => { num.value = rango.value; pintarRango(rango); actualizar(); });
    num.addEventListener("input", () => { rango.value = num.value; pintarRango(rango); actualizar(); });
  });
}

/* ---------- Actualización ---------- */

let ultimas = [];

function dibujarTodo() {
  if (!ultimas.length) return;
  dibujarEvolucion(ultimas);
  dibujarDona(ultimas[ultimas.length - 1]);
  dibujarAnual(ultimas);
}

function actualizar() {
  const { v, error } = leer();
  $("error").textContent = error || "";
  if (error) return;

  const filas = calcular(v);
  const fin = filas[filas.length - 1];

  $("rFinal").textContent = eur.format(fin.total);
  $("rMultiplo").textContent = fin.aportado > 0 ? `× ${(fin.total / fin.aportado).toLocaleString("es-ES", { maximumFractionDigits: 2 })} lo aportado` : "";
  $("rAportado").textContent = eur.format(fin.aportado);
  $("rIntereses").textContent = eur.format(fin.intereses);
  $("rReal").textContent = eur.format(fin.real);

  $("tabla").innerHTML = filas.slice(1)
    .map((f) => `<tr><td>${f.anio}</td><td>${eur.format(f.aportado)}</td><td>${eur.format(f.intereses)}</td><td>${eur.format(f.total)}</td><td>${eur.format(f.real)}</td></tr>`)
    .join("");

  ultimas = filas;
  dibujarTodo();
}

enlazarControles();
enlazarHover();
window.addEventListener("resize", dibujarTodo);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", dibujarTodo);
actualizar();
