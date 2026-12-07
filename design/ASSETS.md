# Inventario de recursos (F01)

Consulta de licencias: 2026-11-21. Todo es **material de demostración** hasta que se reemplace o se confirme.

## Imágenes

| Archivo del proyecto | Origen | Autor | Licencia | Modificaciones | Uso |
|---|---|---|---|---|---|
| `prototype/assets/media/pista-01.jpg` | [Wikimedia Commons: Salsa dancing (7564732146).jpg](https://commons.wikimedia.org/wiki/File:Salsa_dancing_(7564732146).jpg) | Ryan (Toronto, Canadá) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | **Prototipo:** escala de grises, contraste, 900 px. **Sitio (`public/media/pista-01.jpg`):** color original, reducción a 900 px, recompresión; el tratamiento visual es CSS (ver DESIGN.md) | Ilustrativa.  **No es Cachorros.** |
| `prototype/assets/media/pista-02.jpg` | [Wikimedia Commons: Lapic and johnson salsa shine.jpg](https://commons.wikimedia.org/wiki/File:Lapic_and_johnson_salsa_shine.jpg) (original en [Flickr](https://www.flickr.com/photos/joelriedesel/8593893708)) | Joel Riedesel | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | **Prototipo:** escala de grises, contraste, 1600 px. **Sitio (`public/media/pista-02.jpg`):** color original, reducción a 1600 px, recompresión; el tratamiento visual es CSS (ver DESIGN.md) | Ilustrativa.  **No es Cachorros.** |

Condiciones CC BY 2.0: atribución (autor, licencia, enlace, indicación de cambios). La atribución visible está en la sección «Fuentes» del prototipo. Para producción: reemplazar por fotos propias o repetir la verificación y mostrar la atribución en el sitio.
Los originales de trabajo están en `design/media-src/` (no versionable, ver `.gitignore`).
Dos candidatas adicionales se descartaron: una por error de descarga y otra de dominio público sin autor identificable.

## Copias en el producto

`public/brand/*` y `src/app/fonts/*` son copias de los recursos de arriba; `public/media/pista-0{1,2}.jpg` se regeneran **a color** desde `design/media-src/` (`ryan.jpg` → pista-01, `joel.jpg` → pista-02), con las mismas licencias y atribuciones. En la interfaz cada foto lleva la etiqueta «Foto ilustrativa · no es Cachorros».

## Pendientes del propietario

- **Logo vectorial** (SVG/PDF): reemplaza los recortes `public/brand/huella.png`, `lettering.png` y `firma.png`.
- **Fotos y videos propios**, con permiso de las personas retratadas: reemplazan `public/media/` y `DEMO_EVENTS`/`DEMO_ARCHIVE` en `src/lib/demo-data.ts`; después se quitan la etiqueta de demostración y la atribución CC BY.

## Marca

| Archivo | Origen | Nota |
|---|---|---|
| `prototype/assets/brand/logo-original.jpeg` y `public/brand/logo-original.jpeg` | `E:/Trabajo/Freelance/Clientes/Cachorros/Assets/logo.jpeg` (aportado por el cliente) | Original sin modificar. |
| `prototype/assets/brand/huella.png`, `lettering.png`, `firma.png` | Recortes del original con transparencia por luminancia (ffmpeg) | Derivados sin deformar. Pedir el vectorial. |

## Tipografías (autoalojadas, `prototype/assets/fonts/`)

| Fuente | Autor | Licencia | Paquete |
|---|---|---|---|
| Jost (variable, latin + latin-ext) | Owen Earl | SIL OFL 1.1 | `@fontsource-variable/jost` 5.3.0 |
| Atkinson Hyperlegible Next (variable) | Braille Institute | SIL OFL 1.1 | `@fontsource-variable/atkinson-hyperlegible-next` |

## Datos ficticios

Evento «Noche de Salsa y Bachata», «Fusión de fin de año», «Bachata sensual»; salón de ejemplo en Alta Gracia; precio $ 12.000; alias `cachorros.demo`; titular, personas, operaciones y QR de ejemplo. Nada es información verificada de Cachorros.
