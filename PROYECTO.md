# VibeThon 2026 · Reto Rosinelda

## Estado y siguiente paso

**11 de diciembre de 2026.** La carta pública y el panel de gestión están publicados en el mismo proyecto de Vercel. Ambos leen y escriben mediante la API propia y Turso Cloud en el plan Starter. Hay 24 productos en caja, 21 en la carta pública, 14 insumos, 63 relaciones de receta y 71 archivos de marca y producto en Vercel Blob. El repositorio público conserva el historial de desarrollo. [Sitio](https://la-rosinelda-vibethon-2026.vercel.app/) · [GitHub](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026)

**Experiencia pública.** Rosinelda, Tropical y Amor tienen miniatura y selección directa por toque, clic, deslizamiento o teclado. Cada una conserva su selección y reproduce en bucle dos planos reales, silenciosos, con montaje y encuadre propios de la portada. La portada combina crema y cacao con celeste para Rosinelda, amarillo para Tropical y cereza para Amor. Mientras una copa está seleccionada, las letras trazan una onda escalonada con sombra y una pincelada con una fruta del material de Rosinelda se mueve tras el título. El botón principal conserva el rojo de la marca. Pausar detiene la escena. Con movimiento reducido o ahorro de datos, el visitante puede iniciar el video a voluntad. La cabecera de la carta cambia al filtrar y alterna encuadres cuando el producto dispone de otro plano. Las seis tarjetas con fotos adicionales permiten cambiar de ángulo y conservarlo al abrir la ficha. En Visítanos, la portada original «El placer de saborear» aparece antes de los carteles individuales. La imagen nítida se mece sobre un fondo difuminado; se puede pausar, ampliar a 3417 × 1300 px o elegir uno de sus seis productos. Las 20 películas de las fichas siguen disponibles en Full HD con controles y recorrido por gesto vertical.

**Marca y Vibe Pack.** El participante compartió el 11 de diciembre una aclaración del grupo de la organización que identifica el propio Drive de Rosinelda como Vibe Pack y sitúa las fuentes en la carpeta Fonts. El SVG proviene del ZIP adjunto y los siete HEX de la guía se usan en el sitio y el panel. En la presentación se muestra la interacción implementada con el material del pack: elegir una copa por su miniatura y ver sus dos planos. La aclaración compartida no nombra un componente concreto adicional. La fuente es Myriad Pro Bold donde está disponible y Open Sans es el respaldo web autorizado en la guía. [Material del reto](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa)

**Venta verificada en producción.** El comprobante **000001** quedó vigente. Dos Copas Rosinelda sumaron USD 9,00 antes del descuento de USD 0,25. El IVA fue USD 1,31 y el total USD 10,06. Se registró el intento de tarjeta rechazado y un pago aprobado en efectivo con USD 15,00 y USD 4,94 de vuelto. Se cotejaron factura, incremento del total de efectivo y salida de seis bolas de helado, 240 g de fruta y 50 g de frutilla. El panel permite consultar el comprobante por número y seguir sus movimientos. Los productos, precios y cobros son de demostración.

**Acceso.** La navegación pública solo ofrece la experiencia de visita. Los gráficos de ventas, el inventario y los comprobantes requieren una sesión del equipo. Los dos roles de producción tienen claves privadas distintas de las de la instalación local documentadas para el jurado. La rotación revocó las sesiones anteriores y conservó ventas, facturas y stock. Al cerrar sesión también se limpia la interfaz de otras pestañas.

**Pruebas.** Once pruebas de Turso local pasaron. Playwright comprobó la onda continua del título después de su entrada, la pausa, la preferencia de movimiento reducido, los distintos planos y el cartel completo en móvil y escritorio. Se verificaron los seis destinos de la portada ilustrada y se comprobó que cambiar de foto en una tarjeta mantiene el ángulo elegido en su ficha. Se cotejaron los dos gráficos con tres ventas por USD 20,13, con una tarjeta rechazada y con la anulación de las ventas en una base aislada. En producción, el acceso anónimo al resumen, a los movimientos y a los comprobantes devuelve 401. Las claves antiguas se rechazaron y se validaron los dos roles en el panel de producción. Se cotejaron los importes de los gráficos con el resumen de Turso y se comprobó que cerrar sesión limpia también una segunda pestaña abierta. Las rutas con barra final conservan los filtros al redirigir. Con la carga de la carta interrumpida, el menú móvil sigue operativo y Reintentar recupera el catálogo y los favoritos. Playwright comprobó ambos roles, la corrección del pedido tras un cambio de precio en otro dispositivo y la restitución de stock al anular en una base de prueba. Las grabaciones de caja y carta proceden de producción en Chrome de escritorio y Pixel 7 emulado. Se comprobaron las tres películas en el alias público, la búsqueda, los filtros y la reproducción en la propia tarjeta. Las tres miniaturas caben entre 320 y 1440 px. Se verificaron las URL de los 71 recursos en Blob. En producción se editó el precio de demostración del mocaccino desde administración, se observó el cambio en caja y en la carta abierta y se restauró y verificó el precio original de USD 3,00.

**Entrega preparada.** Están publicados el repositorio, la aplicación y un único pitch no listado de 3:56,6. El video contiene la identidad del Vibe Pack, sus copas en movimiento, el sitio y la gestión en ambos tamaños, el esquema de Turso, la venta 000001 y el uso de IA. Incluye narración y subtítulos en español. [GitHub](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026) · [Vercel](https://la-rosinelda-vibethon-2026.vercel.app/) · [YouTube](https://youtu.be/hCMeTqegLQQ)

**Punto de reanudación.** Falta registrar estos tres enlaces y conservar la confirmación del comité cuando esté disponible el formulario oficial. Facilitar al jurado las claves de producción por un canal privado al entregar. Las bases y el material compartido dejan ese enlace sin indicar. [Recorrido para el jurado](README.md)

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

**Cierre pendiente de confirmar.** El PDF deja el calendario y el formulario sin completar y fija el cierre exactamente 72 horas después del stream. Instagram anuncia viernes 11 a las 00:00 y domingo 13 a las 23:59 de diciembre de 2026, además de 4 minutos repartidos en 2 de pitch y 2 de demo. Si el stream empieza en el horario anunciado, las 72 horas se cumplen el lunes 14 a las 00:00. Usar el domingo 13 a las 23:59 como referencia conservadora de trabajo, en hora de Ecuador continental, hasta que el comité confirme. La ficha pública de IEEE UTN también sitúa la actividad del 11 al 13 de diciembre y anuncia cuatro minutos. En las fuentes disponibles no figura la dirección del formulario de entrega. [Agenda de IEEE UTN](https://utn-web-ieeesb.vercel.app/eventos)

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
| 4. Publicación y marca | Cómo subir imágenes a Blob, mantener catálogo/promociones sincronizados y aplicar el Vibe Pack entregado. | Una ficha de producto en caja y en el sitio que comparte los datos de Turso. |
| 5. Demostración | Preparar datos y un recorrido reproducible, registrar usos concretos de IA y diseñar el pitch contra los requisitos. | Plan de grabación con el despliegue real y checklist de admisión. |

Referencias técnicas. [SDK TypeScript de Turso](https://docs.turso.tech/sdk/ts/reference) · [Transacciones de SQLite](https://www.sqlite.org/lang_transaction.html) · [Vercel Blob](https://vercel.com/docs/vercel-blob)

## Margen para diferenciar la propuesta

Las bases fijan los ocho módulos, el comportamiento mínimo de cada uno, Turso, Vercel, Vercel Blob y el Vibe Pack. Dejan libres el diseño, la organización de la aplicación, el framework, el esquema de datos, los flujos de interacción y los extras.

Con el tiempo disponible, la propuesta de trabajo es hacer que el flujo de caja sea rápido y claro en móvil y que el inventario ayude a decidir qué se puede vender. La caja ya muestra cuántas porciones se pueden preparar con las recetas y existencias actuales. Identificar el insumo limitante por nombre queda como mejora opcional.

**Fuentes de las reglas.** [Bases oficiales, págs. 1–6](<C:/Users/Usuario/Downloads/VibeThon 2026 - Bases Oficiales .pdf>) y capturas del anuncio de Instagram de @ecu.cs.week.2026 compartidas por el usuario. Las prioridades de investigación son una propuesta de trabajo.
