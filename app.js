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

  const margenIzq = 64, margenInf = 24, margenSup = 8;
  const max = Math.max(...filas.map((f) => f.total), 1);
  const altoUtil = alto - margenInf - margenSup;
  const paso = (ancho - margenIzq) / filas.length;
  const barra = Math.max(2, paso * 0.7);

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
    ctx.fillStyle = colA; ctx.fillRect(x, base - hA, barra, hA);
    ctx.fillStyle = colI; ctx.fillRect(x, base - hA - hI, barra, hI);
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
actualizar();
