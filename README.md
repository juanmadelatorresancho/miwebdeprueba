# Calculadora de ahorro

Web estática (HTML, CSS y JS sin dependencias). Abre `index.html` en el navegador.

Calcula el capital final con aportaciones mensuales e interés compuesto (capitalización mensual) y su valor real descontando la inflación.

## Copia automática a OneDrive

Con cada push, en cualquier rama, GitHub Actions copia los archivos a
`Documentos/GitHub/MIWEBDEPRUEBA` en OneDrive (`.github/workflows/copiar-a-onedrive.yml`).
No borra nada en OneDrive: solo añade o actualiza.

Configuración (una sola vez):

1. Instala [rclone](https://github.com/rclone/rclone) en tu ordenador.
2. Ejecuta `rclone config`, crea un remoto llamado `onedrive` de tipo OneDrive,
   autoriza en el navegador y elige "OneDrive Personal".
3. Ejecuta `rclone config show onedrive` y copia toda la salida, incluida la línea `[onedrive]`.
4. En GitHub: *Settings → Secrets and variables → Actions → New repository secret*,
   nombre `RCLONE_CONFIG`, y pega lo copiado.

Si la autorización caduca (rclone indica que ocurre tras 90 días sin uso),
repite los pasos 2–4.

## Página personal de prueba

En la carpeta `personal/`: abre `personal/index.html` en el navegador. Sustituye «Tu Nombre» y los textos de ejemplo por los tuyos. El formulario de contacto es solo de demostración y no envía mensajes.
