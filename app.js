"use strict";

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

const campos = ["inicial", "mensual", "anios", "interes", "inflacion"];
const $ = (id) => document.getElementById(id);

/**
 * Simula mes a mes: capitalización mensual (tipo anual / 12)
 * y aportación al final de cada mes. Devuelve un registro por año.
 */
function calcular({ inicial, mensual, anios, interes }) {
  const r = interes / 100 / 12;
  let saldo = inicial;
  let aportado = inicial;
  const filas = [];
  for (let anio = 1; anio <= anios; anio++) {
    for (let m = 0; m < 12; m++) {
      saldo = saldo * (1 + r) + mensual;
      aportado += mensual;
    }
    filas.push({ anio, aportado, intereses: saldo - aportado, total: saldo });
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

/** Aclara (f>0) u oscurece (f<0) un color hexadecimal #rrggbb. */
function tono(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)));
  return `rgb(${c.join(",")})`;
}

/** Dibuja una barra como prisma: cara frontal, superior y lateral. */
function prisma(ctx, x, y, w, h, color, d) {
  if (h <= 0) return;
  const dy = d * 0.6;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, tono(color, 0.15));
  g.addColorStop(1, tono(color, -0.05));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = tono(color, -0.3); // lateral
  ctx.beginPath();
  ctx.moveTo(x + w, y); ctx.lineTo(x + w + d, y - dy);
  ctx.lineTo(x + w + d, y + h - dy); ctx.lineTo(x + w, y + h);
  ctx.fill();
  ctx.fillStyle = tono(color, 0.35); // superior
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + d, y - dy);
  ctx.lineTo(x + w + d, y - dy); ctx.lineTo(x + w, y);
  ctx.fill();
}

function dibujar(filas) {
  const canvas = $("grafico");
  const dpr = window.devicePixelRatio || 1;
  const ancho = canvas.clientWidth;
  const alto = 260;
  canvas.width = ancho * dpr;
  canvas.height = alto * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, ancho, alto);

  const css = getComputedStyle(document.documentElement);
  const colA = css.getPropertyValue("--aportado").trim();
  const colI = css.getPropertyValue("--intereses").trim();
  const colT = css.getPropertyValue("--suave").trim();

  const margenIzq = 64, margenInf = 24, margenSup = 16;
  const max = Math.max(...filas.map((f) => f.total), 1);
  const altoUtil = alto - margenInf - margenSup;
  const paso = (ancho - margenIzq) / filas.length;
  const barra = Math.max(2, paso * 0.6);
  const prof = Math.min(12, paso * 0.18); // profundidad del efecto 3D

  ctx.font = "11px system-ui, sans-serif";
  ctx.fillStyle = colT;
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const valor = (max / 4) * i;
    const y = margenSup + altoUtil - (valor / max) * altoUtil;
    ctx.fillText(eur.format(valor), margenIzq - 8, y + 4);
    ctx.strokeStyle = "#e4e9ef";
    ctx.beginPath(); ctx.moveTo(margenIzq, y); ctx.lineTo(ancho, y); ctx.stroke();
  }

  ctx.textAlign = "center";
  const cadaN = Math.ceil(filas.length / 15);
  filas.forEach((f, i) => {
    const x = margenIzq + i * paso + (paso - barra) / 2;
    const hA = (Math.min(f.aportado, f.total) / max) * altoUtil;
    const hI = (Math.max(f.intereses, 0) / max) * altoUtil;
    const base = margenSup + altoUtil;
    prisma(ctx, x, base - hA, barra, hA, colA, prof);
    prisma(ctx, x, base - hA - hI, barra, hI, colI, prof);
    if (f.anio % cadaN === 0 || f.anio === 1) {
      ctx.fillStyle = colT;
      ctx.fillText(f.anio, x + barra / 2, alto - 6);
    }
  });
}

let ultimas = [];

function actualizar() {
  const { v, error } = leer();
  $("error").textContent = error || "";
  if (error) return;

  const filas = calcular(v);
  const fin = filas[filas.length - 1];
  const real = fin.total / Math.pow(1 + v.inflacion / 100, v.anios);

  $("rFinal").textContent = eur.format(fin.total);
  $("rAportado").textContent = eur.format(fin.aportado);
  $("rIntereses").textContent = eur.format(fin.intereses);
  $("rReal").textContent = eur.format(real);

  $("tabla").innerHTML = filas
    .map((f) => `<tr><td>${f.anio}</td><td>${eur.format(f.aportado)}</td><td>${eur.format(f.intereses)}</td><td>${eur.format(f.total)}</td></tr>`)
    .join("");

  ultimas = filas;
  dibujar(filas);
}

campos.forEach((c) => $(c).addEventListener("input", actualizar));
window.addEventListener("resize", () => ultimas.length && dibujar(ultimas));

// Inclinación 3D de las tarjetas siguiendo el ratón
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".tarjeta, .dato").forEach((el) => {
    const max = el.classList.contains("dato") ? 10 : 3; // grados
    el.addEventListener("mousemove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `rotateX(${-py * max}deg) rotateY(${px * max}deg) translateZ(6px)`;
    });
    el.addEventListener("mouseleave", () => { el.style.transform = ""; });
  });
}
actualizar();
