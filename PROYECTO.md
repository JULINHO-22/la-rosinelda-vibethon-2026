# VibeThon 2026 · Reto Rosinelda

## Estado y siguiente paso

**Segunda versión del prototipo visual.** El usuario descartó la estética de periódico y el montaje de varios planos ligado al desplazamiento. El [catálogo](catalogo/index.html) ahora abre con un carrusel de tres copas. Usa rosa, rojo cereza, tipografía redondeada y transiciones breves. Las composiciones de portada son adaptaciones con IA de las fotos del Drive. Las ocho fichas muestran las fotos originales optimizadas. Las descripciones son provisionales y se evitaron precios sin confirmar. Los favoritos se guardan en el navegador, sin cuenta. Desde la raíz, ejecutar `node catalogo/servir.mjs 4174` y abrir [la vista local](http://127.0.0.1:4174/).

**Video y pruebas.** El [Banana Split del Drive](https://drive.google.com/file/d/1d7P7ny531YmKyqtbXHODvRWlM5Ka9G-9/view) se muestra después del catálogo, con enlace directo «En video». Es una toma cenital continua del segundo 2,12 al 4,08, sin sonido. Bajar o subir cambia el fotograma. El botón y la barra dan control manual. Con movimiento reducido solo se carga el video bajo petición. Playwright en Chrome comprobó escritorio de 1586 × 992 y Pixel 7 emulado de 412 × 839. Se verificaron el avance, el retroceso, la pausa, los controles, la navegación, el cambio de copa, los filtros, la persistencia de favoritos, las fichas y la devolución del foco. Se comprobó el ancho de 320 a 1920 px y la imagen de respaldo al bloquear el MP4. Falta validar en dispositivos físicos y en producción.

**Siguiente paso.** Confirmar el cierre, el formulario y el Vibe Pack. Llevar el catálogo de demostración a Turso y los medios a Vercel Blob al integrar la aplicación final. La primera prueba de operación sigue siendo verificar que una venta aprobada quede completa en Turso y que los intentos rechazados queden registrados.

## Qué exige el reto

Una aplicación web responsiva para celular y computador, con gestión interna y promoción pública de La Rosinelda, heladería de Ibarra. Las dos experiencias pertenecen al mismo proyecto y consultan su backend y Turso. Los datos operativos salen de la base, sin pantallas simuladas ni registros embebidos en el código. Las simulaciones autorizadas de pago y facturación se ejecutan y persisten de verdad.

| Módulo obligatorio | Alcance y comprobación |
| --- | --- |
| Catálogo | Sabores, conos, copas, toppings y bebidas con precio, categoría, imagen y estado activo/inactivo. Crear, editar y desactivar. Cambiar un precio y comprobar el cambio inmediato en caja. |
| Punto de venta | Pedido con cantidades y descuentos. Calcular subtotal, IVA configurable con 15 % por defecto y total al centavo. |
| Pagos simulados | Efectivo con vuelto, tarjeta con regla de prueba que permita aprobar o rechazar y transferencia con referencia. Persistir cada intento con su estado. Solo la aprobación cierra la venta. |
| Facturación | Número secuencial único, cliente ficticio o «Consumidor final», detalle, subtotal, IVA, total y medio de pago. Consultar, imprimir y anular con motivo. Una anulación devuelve stock. |
| Inventario | Insumos con stock actual y mínimo, ingresos, historial y alertas. Receta por producto, salida automática por venta y bloqueo por stock insuficiente. |
| Panel de gestión | Ventas del día, productos más vendidos, alertas de stock y totales por medio de pago. Los datos deben cuadrar con las ventas. |
| Acceso por rol | Administrador con acceso total. Cajero con acceso para vender y consultar, sin permiso para editar catálogo, precios o inventario. |
| Sitio promocional | Acceso público sin cuenta, presentación, catálogo, promociones y contacto. Comprobar que un cambio de producto o promoción en el panel llega al sitio. |

## Tecnología y reglas

- Turso en el plan gratuito, con esquema propio. Backend mediante rutas API del mismo proyecto desplegado en Vercel. Imágenes de catálogo y sitio público en Vercel Blob. Frontend libre.
- La app usa su propio backend para los datos. Las bases excluyen APIs externas. Las claves se configuran en variables de entorno de Vercel y quedan fuera del repositorio.
- Guardar dinero en centavos enteros. Un error en la venta aprobada debe revertir el conjunto de operaciones. Se exige persistir el intento rechazado aunque no cierre la venta.
- Comprobantes internos de demostración sin SRI, pasarelas reales ni datos reales de tarjetas o personas. Usar identificaciones ficticias. Un script carga catálogo, insumos, recetas y usuarios demo.
- Vibe Pack obligatorio anunciado en el stream. Incluye un SVG y tres colores HEX como base de toda la app, más una microanimación o componente que debe verse en la app y en el pitch.
- Participación individual, virtual y gratuita, para miembros activos de IEEE o IEEE Computer Society. La inscripción requiere número de miembro. Se fomentan las herramientas de IA, con responsabilidad del participante por la entrega. Se permiten bibliotecas de componentes y arranques de frameworks. Se prohíben plantillas comerciales completas. Mantener commits progresivos durante el evento. El soporte es por Discord y rigen las reglas de juego limpio.

## Entrega y evaluación

1. **GitHub público.** Código, commits progresivos y README con stack, uso de IA, mapa de datos, instrucciones de prueba y credenciales de demostración.
2. **URL de producción en Vercel.** Debe funcionar contra Turso.
3. **Video único en YouTube, público o no listado.** El PDF exige de 2:00 a 4:00, grabado sobre producción. Un video fuera del rango descalifica y el enlace enviado es definitivo. Debe mostrar a Rosinelda y su problema, ambas experiencias en móvil y computador, backend y relaciones del esquema, una venta de punta a punta, el elemento interactivo del Vibe Pack y el uso de IA. Secuencia sugerida en el PDF: 0:00 problema, 0:20 frontend, 1:00 backend y esquema, 1:40 venta completa, 3:20 uso de IA.

El filtro de admisión exige los tres enlaces accesibles, duración válida, los ocho módulos operativos, los dos elementos del Vibe Pack visibles, una venta real contra Turso con pago, factura y stock, y mapa de datos tanto en README como en video. El jurado asigna **35** a funcionalidad y datos, **35** a UI/UX responsiva y accesible, **20** al pitch y **10** al repositorio y proceso. Premios de USD 100, 70 y 40. Las entregas que superan admisión reciben certificado de participación.

**Cierre pendiente de confirmar.** El PDF deja el calendario y el formulario sin completar y fija el cierre exactamente 72 horas después del stream. Instagram anuncia viernes 11 a las 00:00 y domingo 13 a las 23:59 de diciembre de 2026, además de 4 minutos repartidos en 2 de pitch y 2 de demo. Si el stream empieza en el horario anunciado, las 72 horas se cumplen el lunes 14 a las 00:00. Usar el domingo 13 a las 23:59 como referencia conservadora de trabajo, en hora de Ecuador continental, hasta que el comité confirme. Confirmar también el formulario, la zona horaria y el formato final del video antes de exportarlo.

## Material de marca y producto

- El manual describe una heladería, cafetería y frutería tradicional de Ibarra que abrió en 1988. Da referencias de marca, tipografía, colores y aplicaciones gráficas. Sus cinco colores corresponden al manual y el Vibe Pack se revela por separado. [Manual de marca](https://drive.google.com/file/d/1HRKvy0CevjEA2ZHj44ihW7dHMqspgb3-/view)
- El Drive contiene artes de perfil y portada, una fuente Myriad Pro Bold, tres PNG de apoyo, fotos organizadas en 20 carpetas de producto, 21 artes fotográficos y videos individuales, horizontal y vertical. Hay material para Copa Rosinelda, Copa Tropical, Banana Split, granizados y otros productos. Usar el material para investigar el catálogo visual y verificar precios, recetas, promociones y contacto antes de presentarlos como reales. Para la operación se pueden usar datos de prueba. [Carpeta Rosinelda](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa)

## Investigación priorizada

El 11 de diciembre se revisaron skills locales y externas, plataformas de caja y referentes de heladerías. La recomendación visual es una carta de heladería contemporánea con fotografías reales de Rosinelda y una caja táctil con disponibilidad antes del cobro. Las candidatas de instalación, referencias y pruebas técnicas están en [INVESTIGACION.md](INVESTIGACION.md).

| Prioridad | Qué investigar | Resultado esperado |
| --- | --- | --- |
| 1. Transacción de venta | Cliente de Turso en Vercel, rollback, concurrencia por último insumo, reintentos, factura secuencial y persistencia de intentos rechazados. | Probar pago aprobado, rechazado, stock insuficiente, doble envío y error a mitad de la operación. Verificar las filas que quedan en Turso. |
| 2. Modelo y reglas | Productos, recetas, insumos, movimientos, ventas, líneas, intentos de pago, facturas, usuarios, promociones y configuración. Definir redondeo, orden del descuento e IVA, unidades y restitución al anular. | Diagrama pequeño que sirva para implementar, documentar y explicar, con varios totales esperados por escrito. |
| 3. Caja y administración | Bocetar un pedido rápido en móvil, mensajes de rechazo, gestión de insumos y permisos del cajero validados en backend. | Flujo usable con poco entrenamiento, más una lista de pruebas por rol. |
| 4. Publicación y marca | Cómo subir imágenes a Blob, mantener catálogo/promociones sincronizados y aplicar el Vibe Pack cuando llegue. | Una ficha de producto en caja y en el sitio que comparte los datos de Turso. |
| 5. Demostración | Preparar datos y un recorrido reproducible, registrar usos concretos de IA y diseñar el pitch contra los requisitos. | Plan de grabación con el despliegue real y checklist de admisión. |

Referencias técnicas para arrancar. [SDK TypeScript de Turso](https://docs.turso.tech/sdk/ts/reference) · [Transacciones de SQLite](https://www.sqlite.org/lang_transaction.html) · [Vercel Blob](https://vercel.com/docs/vercel-blob)

Propuesta de orden para la implementación durante el reto. Desplegar pronto un flujo de venta con datos demo, completar los otros módulos, probar el filtro de admisión y después considerar extras. El anexo propone constructor de helado, caja táctil, esqueletos de carga y errores claros, helado del día, QR de demostración, pantalla de cocina, reposición, puntos y gráficos. Los estados de carga y error también aparecen en la rúbrica.

## Margen para diferenciar la propuesta

Las bases fijan los ocho módulos, el comportamiento mínimo de cada uno, Turso, Vercel, Vercel Blob y el Vibe Pack. Dejan libres el diseño, la organización de la aplicación, el framework, el esquema de datos, los flujos de interacción y los extras.

Con el tiempo disponible, la propuesta de trabajo es hacer que el flujo de caja sea rápido y claro en móvil y que el inventario ayude a decidir qué se puede vender. Ejemplo para explorar: mostrar cuántas porciones se pueden preparar con los insumos actuales y señalar qué insumo limita esa cantidad. El dato saldría de las recetas y existencias que ya exige el reto. Probar su valor y coste después de completar los módulos y verificar el filtro de admisión.

**Fuentes de las reglas.** [Bases oficiales, págs. 1–5](<C:/Users/Usuario/Downloads/VibeThon 2026 - Bases Oficiales .pdf>) y capturas del anuncio de Instagram de @ecu.cs.week.2026 compartidas por el usuario. Las prioridades de investigación son una propuesta de trabajo.

