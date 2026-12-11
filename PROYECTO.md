# VibeThon 2026 · Reto Rosinelda

## Estado y siguiente paso

**11 de diciembre de 2026.** El prototipo local integra el [sitio de Rosinelda](http://127.0.0.1:4174/) y la [gestión](http://127.0.0.1:4174/gestion) con la misma API y Turso embebido. La portada presenta tres fotografías originales a pantalla completa, con un movimiento suave de cámara y transiciones entre copas. Al abrir la portada y al cambiar de copa, el nombre entra letra a letra. Dos trazos vectoriales inspirados en remolinos de crema recorren los márgenes y toman el acento de cada copa. El visitante puede pausar el conjunto o elegir otra copa. Los títulos de Carta, Promociones y Visítanos tienen una entrada breve junto a un trazo de sirope. Las imágenes de escritorio miden 2400 × 1347 px y las móviles 1040 × 1300 px. El fondo usa cacao y lino. Desde el inicio se entra a Helados, Frutería o Cafetería con la categoría ya filtrada. La carta reúne 21 productos públicos y 20 clips Full HD reproducibles en tarjeta y ficha. Caja conserva 24 productos. Los enlaces compartidos señalan el producto dentro de la carta. Las fichas y sus videos se abren al pulsarlos. Promociones incorpora frutas del material gráfico y Visítanos reúne tres carteles originales. Precios, promociones, recetas, existencias y cuentas son de demostración.

**Decisión de marca.** Se aplicaron el SVG de Rosinelda y los siete HEX de la guía entregada al escaparate y al panel. El nombre curvo pertenece al SVG. Los nombres de las copas se componen con Myriad Pro Bold. La vista previa usa el OTF recibido y la versión distribuible tiene Open Sans como respaldo. El paquete entregado contiene el SVG, el PDF y el OTF. Los trazos de crema y sirope son ilustraciones propias del prototipo. La guía de dos páginas deja sin especificar la microinteracción del Vibe Pack y cuáles serían los tres HEX mencionados por separado en las bases.

**Verificado.** Las ocho pruebas del backend pasaron en Turso local. Playwright verificó el sitio público y previamente recorrió los dos roles de gestión en Chrome de escritorio (1440 × 900) y con Pixel 7 emulado (412 × 839). Se comprobaron filtros, favoritos, foto alternativa, adelanto y retroceso de video con rueda y con gesto táctil, movimiento reducido y la fuente que Chrome dibuja. En una base de prueba separada se comprobó el rechazo de tarjeta, venta en efectivo con vuelto, comprobante, anulación y edición de precio como administrador. En la última revisión Playwright comprobó la entrada del nombre al cambiar de copa, el movimiento de los trazos, la rotación automática y la selección manual. Al reanudar el recorrido o cerrar Favoritos, el nombre conserva su posición. Se comprobaron también las tres secciones interiores y la preferencia de movimiento reducido en escritorio y en móvil emulado. Se probó la apertura desde la raíz y enlaces compartidos sin diálogos automáticos, sin ventanas emergentes y sin descargar MP4 en la entrada. El navegador decodificó el clip de prueba a 1920 × 1080. Las cuatro rutas públicas se recorrieron a 320, 412, 768, 1024 y 1440 px sin desbordamiento horizontal. El build local terminó correctamente. El README incluye un recorrido reproducible y el esquema.

**Punto de reanudación.** Con autorización para publicar y acceso a las cuentas del proyecto, configurar Turso Cloud y Vercel Blob, cargar semilla y medios y desplegar en Vercel. Hacer la venta del README desde esa URL, cotejar factura y stock y probar el sitio también en un teléfono físico. En paralelo queda confirmar con el comité la interacción exacta del Vibe Pack, el cierre y el formulario. Después grabar en producción y entregar los tres enlaces. [Arranque y recorrido](README.md)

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

- La guía entregada el 11 de diciembre especifica marrón `#61340E`, marrón claro `#875C38`, beige `#D9C090`, rojo `#BB1F34`, amarillo `#FBD356`, celeste `#7DCBE3` y blanco `#FFFFFF`. Indica Myriad Pro en todo el texto, con Open Sans como respaldo. Solo se entregó el peso Bold. El ZIP trae copias idénticas del PDF y el OTF y el original vectorial de la marca. [Guía, páginas 1 y 2](<C:/Users/Usuario/Downloads/Guía visual · La Rosinelda.pdf>) · [ZIP entregado](<C:/Users/Usuario/Downloads/rosinelda_logo_Color.zip>) · [SVG incorporado](catalogo/assets/rosinelda_logo_Color.svg) · [Estilos compartidos](catalogo/marca.css)
- El manual anterior sirve de referencia histórica. Para esta versión se sigue la guía recién entregada. Visit Ibarra corrobora el año de apertura y aporta la dirección y el contacto usados en la sección Visítanos. [Manual anterior](https://drive.google.com/file/d/1HRKvy0CevjEA2ZHj44ihW7dHMqspgb3-/view) · [Ficha municipal de Rosinelda](https://visitibarra.ec/servicios_detalle.php?id=148)
- El Drive contiene artes de perfil y portada, una fuente Myriad Pro Bold, tres PNG de apoyo, fotos organizadas en 20 carpetas de producto, 21 artes fotográficos y videos individuales, horizontal y vertical. Hay material para Copa Rosinelda, Copa Tropical, Banana Split, granizados y otros productos. Usar el material para investigar el catálogo visual y verificar precios, recetas, promociones y contacto antes de presentarlos como reales. Para la operación se pueden usar datos de prueba. [Carpeta Rosinelda](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa)

## Investigación y criterios de prueba

El 11 de diciembre se revisaron skills locales y externas, plataformas de caja y referentes de heladerías. La recomendación visual es una carta de heladería contemporánea con fotografías reales de Rosinelda y una caja táctil con disponibilidad antes del cobro. Las candidatas de instalación, referencias y pruebas técnicas están en [INVESTIGACION.md](INVESTIGACION.md).

| Prioridad | Qué investigar | Resultado esperado |
| --- | --- | --- |
| 1. Transacción de venta | Cliente de Turso en Vercel, rollback, concurrencia por último insumo, reintentos, factura secuencial y persistencia de intentos rechazados. | Probar pago aprobado, rechazado, stock insuficiente, doble envío y error a mitad de la operación. Verificar las filas que quedan en Turso. |
| 2. Modelo y reglas | Productos, recetas, insumos, movimientos, ventas, líneas, intentos de pago, facturas, usuarios, promociones y configuración. Definir redondeo, orden del descuento e IVA, unidades y restitución al anular. | Diagrama pequeño que sirva para implementar, documentar y explicar, con varios totales esperados por escrito. |
| 3. Caja y administración | Bocetar un pedido rápido en móvil, mensajes de rechazo, gestión de insumos y permisos del cajero validados en backend. | Flujo usable con poco entrenamiento, más una lista de pruebas por rol. |
| 4. Publicación y marca | Cómo subir imágenes a Blob, mantener catálogo/promociones sincronizados y aplicar el Vibe Pack cuando llegue. | Una ficha de producto en caja y en el sitio que comparte los datos de Turso. |
| 5. Demostración | Preparar datos y un recorrido reproducible, registrar usos concretos de IA y diseñar el pitch contra los requisitos. | Plan de grabación con el despliegue real y checklist de admisión. |

Referencias técnicas para arrancar. [SDK TypeScript de Turso](https://docs.turso.tech/sdk/ts/reference) · [Transacciones de SQLite](https://www.sqlite.org/lang_transaction.html) · [Vercel Blob](https://vercel.com/docs/vercel-blob)

## Margen para diferenciar la propuesta

Las bases fijan los ocho módulos, el comportamiento mínimo de cada uno, Turso, Vercel, Vercel Blob y el Vibe Pack. Dejan libres el diseño, la organización de la aplicación, el framework, el esquema de datos, los flujos de interacción y los extras.

Con el tiempo disponible, la propuesta de trabajo es hacer que el flujo de caja sea rápido y claro en móvil y que el inventario ayude a decidir qué se puede vender. La caja ya muestra cuántas porciones se pueden preparar con las recetas y existencias actuales. Identificar el insumo limitante por nombre queda como mejora opcional.

**Fuentes de las reglas.** [Bases oficiales, págs. 1–5](<C:/Users/Usuario/Downloads/VibeThon 2026 - Bases Oficiales .pdf>) y capturas del anuncio de Instagram de @ecu.cs.week.2026 compartidas por el usuario. Las prioridades de investigación son una propuesta de trabajo.
