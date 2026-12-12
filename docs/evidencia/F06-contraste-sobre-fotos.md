# Contraste de texto sobre fotos

Medido el 2026-12-11 en la app local. Método: con el texto en transparente se captura el fondo real detrás de su caja y se compara el color del texto contra el percentil 95 de luminancia del fondo (peor caso razonable); «máx» es contra el píxel más claro. AA: 4,5:1 texto normal, 3:1 texto grande.

| Vista | Elemento | p95 | máx | Mínimo | Resultado |
|---|---|---|---|---|---|
| escritorio | Portada: titular | 9.80:1 | 4.86:1 | 3:1 | cumple |
| escritorio | Portada: bajada | — | — | — | omitido (no existe) |
| escritorio | Portada: barra de próxima fecha (título) | — | — | — | omitido (no existe) |
| escritorio | Cierre: titular | 12.39:1 | 8.42:1 | 3:1 | cumple |
| escritorio | Cierre: bajada | 5.68:1 | 4.18:1 | 4.5:1 | cumple |
| escritorio | Portada · Así se baila: nombre de la edición | 17.68:1 | 17.56:1 | 4.5:1 | cumple |
| escritorio | Portada · Así se baila: número de la pieza | 17.90:1 | 17.90:1 | 4.5:1 | cumple |
| escritorio | Galería: nombre de la edición | 17.44:1 | 17.32:1 | 4.5:1 | cumple |
| escritorio | Galería: mes de la edición | 17.79:1 | 17.79:1 | 4.5:1 | cumple |
| móvil | Portada: titular | 9.90:1 | 4.41:1 | 3:1 | cumple |
| móvil | Portada: bajada | — | — | — | omitido (no existe) |
| móvil | Portada: barra de próxima fecha (título) | — | — | — | omitido (no existe) |
| móvil | Cierre: titular | 12.37:1 | 8.36:1 | 3:1 | cumple |
| móvil | Cierre: bajada | 6.76:1 | 4.63:1 | 4.5:1 | cumple |
| móvil | Portada · Así se baila: nombre de la edición | 17.19:1 | 17.06:1 | 4.5:1 | cumple |
| móvil | Portada · Así se baila: número de la pieza | 17.90:1 | 17.90:1 | 4.5:1 | cumple |
| móvil | Galería: nombre de la edición | 17.21:1 | 17.06:1 | 4.5:1 | cumple |
| móvil | Galería: mes de la edición | 17.79:1 | 17.79:1 | 4.5:1 | cumple |
