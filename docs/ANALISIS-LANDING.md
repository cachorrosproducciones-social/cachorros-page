# Análisis de la landing · referencia funcional bailalo.site

Fecha: 2026-11-21. La referencia se usó **solo como guía de estructura y de qué contenido hace falta**; no se copió texto, imágenes ni identidad. Cachorros mantiene su lenguaje: noche, monocromo, logo blanco sobre negro.

## Qué tiene la referencia y qué hicimos con cada cosa

| En la referencia | En Cachorros | Por qué |
|---|---|---|
| Héroe con logo grande, ritmos como chips y 3 llamados a la acción | Héroe a pantalla completa con huella, lettering y firma, titular, chips Salsa · Bachata · Fusiones, «Sacá tu entrada» y «Ver próximas fechas», y una barra con la próxima noche (fecha, lugar, precio) | El logo es el activo de marca; la próxima fecha tiene que verse sin bajar |
| Mosaico de fotos («Nuestros eventos») | «Así se baila»: mosaico de 4 fotos + una pieza con la huella que lleva a la galería | La imagen vende la noche. Hoy hay 2 fotos de terceros recortadas distinto: se reemplazan por fotos propias |
| Sección del salón («Viví la experiencia») | **No incluida** | Los salones son del Valle de Paravachasca y varían; no hay datos validados. Se agrega cuando haya un salón fijo y fotos propias |
| Historia con cifras (+300 personas, 12 años, 100 %) | «Siete años bailando» con narrativa y formatos (Noches, Encuentros, Fusiones) | Solo el dato verificado (siete años, agosto de 2026). No se inventan cifras de asistencia. El patrón «número grande + etiqueta» se evitó a propósito |
| Evento destacado (Social Challenge) con premios y reglamento | «La próxima noche»: foto, estado, fecha, lugar, precio, ficha y compra. Se alimenta del catálogo real | Es la sección que más convierte. Reglamento y premios no existen en el alcance |
| Reglamento en acordeón | Preguntas frecuentes en acordeón (`<details>` nativo) con las dudas reales de la compra por transferencia | Mismo patrón, contenido propio: cuenta, pago, verificación, QR, devolución, agotado |
| Tienda de ropa («El Clóset») | **No incluida** | Fuera del alcance inicial (PRODUCT.md: sin tienda) |
| Llamado final sobre foto | «El próximo Cachorros te espera» con foto oscurecida | Cierra con acción |
| Pie con navegación y redes | Pie de cuatro columnas: marca e Instagram, explorar, mi cuenta, legales | Más orientación y enlaces legales visibles (REQ-11) |
| Navegación con anclas y botón destacado | Cabecera fija con Inicio, Agenda, Galería, Mis entradas y botón «Sacá tu entrada» que apunta a la próxima fecha real | |

## Lo que agregamos y la referencia no tiene

- **«Cómo sacar tu entrada»** en 4 pasos, sobre una banda invertida (blanco y negro). La compra por transferencia no es el flujo habitual del público y hay que explicarla antes de pedir una cuenta.
- **Estados del catálogo** (a la venta, próximamente con fecha de apertura, agotado, venta pausada, cancelado, finalizado) con ícono y texto.
- **Datos del servidor**: la portada, la agenda, la ficha, la galería, la barra de próxima fecha y el sitemap salen de Supabase; un borrador nunca se ve.

## Pendiente (depende del propietario)

Fotos y videos propios (el mosaico y el héroe son el lugar donde más se nota), logo vectorial, sección del salón cuando haya uno fijo, testimonios o cifras **solo si** se pueden respaldar, y WhatsApp o contacto directo si Cachorros lo quiere.
