"use strict";

document.getElementById("anio").textContent = new Date().getFullYear();

// Formulario de demostración: valida los campos pero no envía nada.
const formulario = document.getElementById("formulario");
const aviso = document.getElementById("aviso");

formulario.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!formulario.checkValidity()) {
    aviso.textContent = "Revisa los campos: todos son obligatorios y el correo debe ser válido.";
    aviso.className = "aviso error";
    return;
  }
  aviso.textContent = "¡Gracias! Este formulario es de prueba: el mensaje no se ha enviado.";
  aviso.className = "aviso ok";
  formulario.reset();
});
