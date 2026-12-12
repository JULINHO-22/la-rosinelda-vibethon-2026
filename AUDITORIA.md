# Auditoría de entrega · La Rosinelda

**12 de diciembre de 2026 · Ecuador continental**
La revisión inicial corresponde a [ffc5e2b en GitHub](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026/tree/ffc5e2b) y [Vercel](https://la-rosinelda-vibethon-2026.vercel.app/). Los resultados históricos se conservan como referencia. La sección 3 recoge las correcciones posteriores. Todas las ventas de control de esta revisión se realizaron en bases aisladas.

## Dictamen

Se verificaron los ocho módulos y el ciclo de venta y anulación. Se corrigieron los tres fallos reproducibles del creador, se ampliaron las fichas de sabores y se centralizaron los datos del local. La entrega todavía requiere el video, facilitar el acceso de evaluación y presentar los enlaces al comité. La inscripción y la membresía son verificaciones personales.

**Fuentes.** Bases oficiales de VibeThon 2026, págs. 1 a 6. Guía visual de La Rosinelda, págs. 1 y 2. Aclaración del grupo transmitida por el participante el 11 de diciembre sobre el [Drive de Rosinelda](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa) como Vibe Pack. Anuncio de @ecu.cs.week.2026 compartido por el participante y [agenda del organizador](https://utn-web-ieeesb.vercel.app/eventos). En la carpeta raíz de Drive se encontraron materiales de marca, fuentes, imágenes y videos. No se identificó allí una rúbrica adicional.

## 1. Filtro de admisión

Las seis condiciones de la página 4 son acumulativas. La puntuación del jurado viene después.

| Condición | Resultado de esta revisión |
| --- | --- |
| Video de YouTube de 2 a 4 minutos | Pendiente del participante. Público o no listado. El enlace anterior en el README se identifica como referencia. |
| Acceso al repositorio, sitio y video | GitHub público y Vercel accesibles. Se abrió el panel con ambos roles. Quedan por comprobar el acceso del jurado y el video final. |
| Ocho módulos operativos | Presentes. Se verificó el flujo ordinario y se incorporaron las pruebas de regresión de la sección 3. |
| Dos elementos del Vibe Pack visibles | SVG de marca, paleta, movimiento de las copas y transición al video comprobados. La aclaración del grupo identifica el Drive como paquete. No se encontró evidencia de otro gesto específico obligatorio. Mostrar esta interacción en el pitch. |
| Venta completa persistida | Turso conserva pago, venta, comprobante y movimientos de la venta 000008, incluida su anulación posterior. Se reprodujo de nuevo todo el ciclo en una base de control. Para la grabación usar una venta nueva en Vercel. |
| Mapa en README y en pitch | El diagrama Mermaid se renderiza en GitHub sin iniciar sesión. Falta verlo en el video. |

## 2. Los ocho módulos de la página 2

| Módulo | Evidencia comprobada | Estado |
| --- | --- | --- |
| 1. Catálogo | 24 productos con precio, imagen, categoría, estado y receta. 21 públicos, 5 sabores activos y 2 promociones. Se creó, editó y desactivó un producto. Se creó y desactivó un sabor. Cambiar una copa de $4,50 a $5,15 actualizó la caja abierta en aproximadamente 0,6 a 1,1 segundos. | Verificado. Ver edición individual en la sección 3. |
| 2. Punto de venta | Dos copas de $4,50, descuento de $0,25, base de $7,61, IVA de $1,14 y total de $8,75. Con $15,00 el vuelto fue $6,25. La tasa es configurable y la publicada está al 15 %. | Verificado al centavo. |
| 3. Pago simulado | Efectivo con vuelto, tarjeta A aprobada, tarjeta B rechazada y transferencia con referencia. El rechazo conservó el pedido y registró el intento. El reintento aprobado generó una venta. También se comprobó la doble pulsación. | Verificado. La tarjeta de rechazo es intencional. |
| 4. Facturación | Secuencia, consumidor final, identificadores ficticios actuales, detalle, base, descuento, IVA, total y método. Consulta, QR, impresión de una y dos páginas, anulación motivada y devolución del stock. | Verificado en nuevas ventas. Excepción histórica documentada abajo. |
| 5. Inventario | 14 insumos. Se probaron cantidades y mínimos, ingreso de mercadería, recetas, salida automática, bloqueo por faltantes, alerta, historial, reposición y reversión. Seis bolas, 240 g de fruta y 50 g de frutilla volvieron al anular dos copas. | Verificado con la configuración actual. Validación adicional de recetas en la sección 3. |
| 6. Panel de gestión | Ventas del día, más vendidos, mínimos, importes por forma de pago, horas y sabores. Tras anular la única venta de la prueba, la suma volvió a cero. Dos nuevas ventas de $2,25 por tarjeta y transferencia sumaron $4,50 y $0,58 de IVA. | Verificado. |
| 7. Acceso por rol | Inicio y cierre de sesión de administrador y cajero en Vercel. Sin sesión el panel y los retiros devolvieron 401. En local, seis operaciones administrativas con el rol de caja devolvieron 403. El cajero puede consultar datos sin botones de edición. | Verificado. Coordinar acceso de evaluación. |
| 8. Sitio promocional | Inicio, catálogo, promociones y visita son públicos. Se comprobaron video, cambio de copa, carta, precios, ubicación, Nela y pedido. Una promoción de prueba del 10 % cambió $2,50 a $2,25 en caja y en la web al volver a cargar. | Verificado. Una pestaña pública ya abierta puede requerir recarga. La exigencia de inmediatez del PDF se refiere a caja. |

### Integridad en Turso

En la lectura de producción había **16 ventas, 16 facturas consecutivas, 16 pagos aprobados y 3 rechazados**. Las 16 ventas tenían líneas, pago por el mismo importe, comprobante y movimiento de salida. Una estaba anulada. Ningún stock negativo ni diferencia en los movimientos de restitución de esa venta. El comprobante 000008 conserva el total de $4,50, IVA de $0,59, tres consumos y tres devoluciones. Los totales son una fotografía de la revisión y pueden cambiar con nuevas pruebas.

El comprobante histórico 000001 corresponde al esquema previo de IVA añadido y carece de la ficha fiscal ficticia que se añadió después. Se conserva como registro histórico. Para explicar los importes actuales, usar un comprobante emitido con la versión vigente. La batería automatizada también fuerza fallos después del descuento de inventario y durante el registro del retiro y comprueba la reversión.

## 3. Correcciones y pruebas de regresión

Los tres problemas se reprodujeron primero en una copia en memoria. Las correcciones se probaron en bases aisladas. Las pruebas que editan datos comerciales nunca apuntan a producción.

| Prueba | Antes de la corrección | Resultado comprobado |
| --- | --- | --- |
| Cambiar el nombre y el precio de la salsa en Gestión | La factura usaba el nuevo nombre, pero la web y Nela seguían indicando chocolate. | El creador, el pedido, el retiro y Nela consultan el componente activo del catálogo. Los importes de la compra coinciden con los del comprobante. |
| Dejar el cono sin helado en la receta | Gestión y disponibilidad lo aceptaban y el pago fallaba. | Gestión exige una bola y el envase para el cono. Disponibilidad y cobro bloquean también recetas antiguas incompatibles. |
| Desactivar solo la salsa | Se ocultaba el creador completo. | Continúan disponibles los sabores y las bases activas. La salsa se retira de la selección y del total. |

**Cómo repetir las pruebas.** Ejecutar `npm run verificar` según el [README](README.md). Ver [pruebas del navegador](tests/ui/tienda.test.mjs), [variantes y comprobantes](tests/variantes.test.mjs), [consultas a Nela](tests/consultas-nela.test.mjs) y [datos del local](tests/contacto.test.mjs).

**Sabores.** En [Gestión](catalogo/gestion.js) cada sabor tiene nombre, tono, foto, categoría, precio por bola con IVA y disponibilidad. La [base](scripts/schema.sql) guarda la diferencia respecto a la bola base. Se conserva al cambiar el precio de la base. La foto y la categoría se heredan hasta personalizarlas. El servidor verifica los importes en cada venta y conserva nombre e importe en los comprobantes nuevos.

**Ficha del local.** La web y la gestión leen ubicación, año, historia y canales desde Turso. Los valores iniciales se cargan con [la migración del perfil](scripts/contacto.mjs). Las pruebas cambian la ficha y comprueban lo que ve el público.

## 4. Reglas técnicas, simulación y participación

| Regla | Comprobación |
| --- | --- |
| Proyecto único y tecnologías obligatorias | Web, gestión y ruta propia [api/tienda.js](api/tienda.js) en el mismo proyecto de Vercel. Integración Turso disponible, plan Starter con costo mensual de $0 verificado en la instalación. Esquema y transacciones propios. |
| Imágenes en Vercel Blob | Equipo Hobby. Las 117 URL de medios de la base apuntan a Blob y respondieron con contenido. Se comprobó también la fuente de respaldo. [Condiciones de Blob para Hobby](https://vercel.com/docs/vercel-blob/usage-and-pricing). |
| Sin API externas de datos | Durante las pruebas en Vercel no se observaron solicitudes de datos a otros orígenes. El navegador restringe las conexiones de datos al dominio de la aplicación. Google Maps, Facebook e Instagram son enlaces. Las bibliotecas se sirven con el proyecto. El almacenamiento exigido se usa para los medios. |
| IA responsable | Nela procesa el texto con un clasificador y reglas en el navegador. En la prueba de paletas, al consultar existencias salieron solo identificador, cantidad y precio al backend propio. No hubo envío de texto a un proveedor de IA. Las reglas permiten IA durante el desarrollo. El pitch debe explicar cómo se usó y cómo se verificó. |
| Claves y tokens | Las variables sensibles se manejan fuera del código. Se analizaron 243 archivos de Git, 62 de la compilación y las líneas agregadas en el historial de la rama principal. No se detectaron los secretos conocidos ni los patrones comprobados. Es una comprobación acotada. |
| Datos de prueba | El dinero se maneja en centavos enteros. Identificaciones de demostración. Caja y retiros simulan pagos sin pasarela ni SRI. La aplicación indica usar nombres y referencias ficticios. Las entradas de texto libre requieren que se respete esa indicación. |
| Datos iniciales y credenciales | Se arrancó una copia limpia de la rama publicada con las instrucciones del [README](README.md). Funcionaron el administrador y el cajero de la instalación local. Se verificó la carga de productos, insumos, recetas y usuarios. Las claves privadas de Vercel son distintas. |
| Identidad y movimiento | El SVG de Blob coincide con el del ZIP por SHA-256. Se comprobaron los siete HEX de la guía en la hoja de marca. La guía admite Open Sans si Myriad Pro no se puede distribuir. La fuente de respaldo está incluida. Se probaron el cambio de copa y la entrada al video. |
| Historial y plantillas | 45 commits progresivos entre el 11 y el 12 de diciembre en la versión auditada. No se identificó una plantilla comercial completa en el código revisado. Las bibliotecas están permitidas. |
| Participación | Individual y virtual. Inscripción con número IEEE y membresía activa IEEE o IEEE Computer Society. La elegibilidad, la autoría individual y la conducta en los canales del evento no se pueden certificar mediante pruebas de software. |

## 5. Rúbrica del jurado

Los puntos son pesos oficiales. La revisión no asigna una calificación en nombre del jurado.

| Criterio | Peso | Evidencia y aspectos pendientes |
| --- | ---: | --- |
| Funcionalidad y base de datos | 35 | Persistencia, roles, rollback, facturación, disponibilidad, alertas, efectivo, tarjeta y transferencia. Se simuló un fallo de carga y «Reintentar» recuperó los 21 productos. Se cubrieron los casos de la sección 3. |
| UI/UX y diseño responsivo | 35 | Público y gestión revisados a 390 y 1440 px. Nela, bolsa y formulario también a 320 px. Sin desbordamiento de página en las rutas y pestañas examinadas a 390 y 1440. En 18 vistas locales analizadas con axe-core no se notificaron infracciones automáticas WCAG 2.0 y 2.1 A/AA. No equivale a certificar accesibilidad, usabilidad en equipos físicos ni valoración estética. |
| Pitch | 20 | Pendiente. Los tiempos por tema son sugeridos. Deben aparecer el problema, web y gestión en móvil y escritorio, arquitectura, mapa y relaciones, una venta completa con inventario y resumen, interacción y uso de IA durante el desarrollo. |
| Repositorio y proceso | 10 | Repositorio público, historial, guía de prueba, tecnologías, IA, cuentas locales y mapa Mermaid renderizado en GitHub. Cerrar la coordinación del acceso remoto y diferenciar el enlace definitivo de la demostración anterior. |

### Anexo opcional

Se observaron el creador de cono o vasito con importes en vivo, la caja adaptable, los indicadores de carga y reintento, el destacado por ventas, la impresión con QR, los retiros con estados, la sugerencia de reposición, el canje de diez compras y los gráficos por hora y sabor. Se probaron pagos, canje y anulaciones en entornos aislados. La alternativa del creador es el vasito y el topping de partida es la salsa. La lista de la página 5 son ideas opcionales, sin puntos fijos independientes.

## 6. Evidencia y entrega

- El 12 de diciembre se verificaron 91 pruebas de lógica y 17 de navegador. El control de contraseña funcionó en móvil y escritorio, incluido el cierre de sesión. Se comprobaron los roles en Vercel y los enlaces de Instagram junto a Facebook en cuatro tamaños de pantalla.

- La [versión corregida e14c4d0](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026/commit/e14c4d0e9d486936c776d2e92e741323dfa3d2ce) pasó [GitHub Actions](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026/actions/runs/48939019177) con pruebas y compilación. En local pasaron las 91 pruebas de lógica y 15 de navegador, sin omisiones. La revisión inicial había cubierto 82 de lógica y 10 de navegador.
- Tras publicar, en móvil y escritorio se abrieron las siete pestañas y el comprobante 000008. El administrador puede editar cada uno de los cinco sabores. Caja solo puede consultar sus fichas. En 320, 390 y 1440 px se verificaron Nela, la consulta de existencias, el cono triple, el vasito y el formulario de retiro. Se bloqueó el envío de pedidos durante esa prueba. Las ventas y el inventario de producción se conservaron.
- Se revisaron localmente la factura impresa, el resumen de prueba y el análisis de accesibilidad. Las capturas privadas se excluyen del repositorio.
- [Sitio público](https://la-rosinelda-vibethon-2026.vercel.app/) · [Panel de evaluación](https://la-rosinelda-vibethon-2026.vercel.app/gestion) · [Repositorio](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026). En Vercel se verificaron los dos roles, las siete pestañas, la factura anulada con QR y el cierre de sesión. Los 62 archivos compilados coincidieron con los publicados. Se consultó la integridad de Turso sin escribir ventas ni cambiar stock.
- **Gestiones aparte del video.** Verificar la inscripción y la membresía si aún queda duda. Obtener el formulario final, coordinar por privado el acceso de ambos roles en Vercel y presentar los tres enlaces. No subir al repositorio contraseñas de producción ni tokens. La documentación incluye las dos cuentas de demostración local. Las bases no aclaran si el jurado aceptará exclusivamente esas cuentas para la evaluación remota.
- **Plazo.** El [sitio de IEEE UTN](https://utn-web-ieeesb.vercel.app/eventos) anuncia el 11 al 13 de diciembre. La captura del organizador fija el domingo 13 a las 23:59, hora continental ecuatoriana. Las bases fijan 72 horas desde el stream y dejan fecha exacta y enlace del formulario en blanco. Tomar como límite de trabajo el domingo 13 de diciembre de 2026 antes de las 23:59, salvo instrucción oficial posterior.
- **Grabación.** YouTube público o no listado, en la URL de producción. El PDF admite de 2:00 a 4:00 y la convocatoria anuncia cuatro minutos en dos mitades. Apuntar a unos 3:55 deja margen de codificación. Verificar duración y acceso sin sesión antes del envío. No se puede reemplazar después de enviar el formulario. El PDF no exige subir el video al repositorio ni publicarlo en el README.
