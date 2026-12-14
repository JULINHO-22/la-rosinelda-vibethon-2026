# La Rosinelda · VibeThon 2026

[Abrir la web](https://la-rosinelda-vibethon-2026.vercel.app/) · [Cuentas de prueba](#acceso-a-la-beta-en-vercel) · [Ver el pedido 000017](#pedido-000017) · [Mapa de la base de datos](#mapa-de-la-base-de-datos) · [Probar en local](#probar-en-local)

Aplicación de demostración para la heladería, frutería y cafetería de Ibarra. Los visitantes pueden explorar la carta, ver los videos y armar un pedido de prueba para retirar en el local. Caja y administración comparten catálogo, precios, recetas e inventario a través de la misma API.

Las cuatro páginas públicas son Inicio, Catálogo, Promociones y Visítanos. En móvil se abren desde «Menú». Los precios de demostración ya incluyen IVA. La misma cifra se muestra en la carta y se cobra en caja. [Abrir la heladería](https://la-rosinelda-vibethon-2026.vercel.app/)

**Tema claro y oscuro.** La primera visita sigue el tema del dispositivo. La luna activa el modo oscuro y el sol vuelve al claro. El navegador recuerda la elección para la tienda, caja y administración. El cambio respeta la preferencia de movimiento reducido y las facturas mantienen el fondo blanco al imprimir.

**Dos gestos para explorar Rosinelda.** En Inicio, toca la mano de la copa central para ver el video o arrastra la copa hacia un lado para cambiarla. En [Visítanos](https://la-rosinelda-vibethon-2026.vercel.app/visitanos#mapa), pulsa «Vista general» para ver los alrededores y «Ver Rosinelda» para regresar. También puedes arrastrar el mapa y usar los botones de zoom. El botón de las cuatro esquinas lo abre a pantalla completa. Allí puedes moverlo en todas las direcciones y acercarlo con dos dedos o con la rueda del ratón. La mira vuelve a centrar el local. Con el teclado, enfoca el mapa y usa las flechas, +, −, Inicio y Escape. La barra en metros se ajusta al zoom. Para obtener indicaciones desde tu ubicación, pulsa «Abrir Google Maps».

[![Cartel interactivo de la Copa Rosinelda con selector de tres copas](demo/portada.webp)](https://la-rosinelda-vibethon-2026.vercel.app/)

## Acceso a la beta en Vercel

[Entrar al panel de gestión](https://la-rosinelda-vibethon-2026.vercel.app/gestion). Estas cuentas de prueba son públicas y comparten los mismos datos. Usa únicamente datos ficticios. Los cambios de catálogo, inventario y ventas persisten y afectan al resto de participantes.

| Rol | Usuario | Contraseña de demostración |
| --- | --- | --- |
| Administrador | `admin` | `admin1` |
| Cajero | `caja` | `caja1` |

Para cambiar de rol, pulsa **Salir** y vuelve a entrar. El administrador empieza en **Catálogo**, gestiona productos, precios, promociones, existencias, IVA y anulaciones. También puede vender. El cajero empieza en **Caja**, registra ventas y gestiona retiros. En **Facturas** puede buscar, descargar e imprimir. En **Consultas** puede ver catálogo, inventario, promociones y resumen. Las pestañas del mismo navegador comparten sesión. Para comparar los dos perfiles a la vez, usa una ventana normal y otra privada. Al terminar la evaluación, rota las dos contraseñas antes de usar el sistema con datos reales.

### Gestión por sección

Selecciona **Catálogo → Cafetería → Nuevo producto**. El formulario recuerda la sección. Puedes cambiarla o elegir **Crear sección**. Filtra por nombre y por estado. **Retirar** desactiva el producto en caja y en el sitio público, y conserva las ventas y la receta. Para recuperarlo, selecciona **Inactivos → Reactivar**. En el punto de venta, los botones de sección muestran solo productos activos.

En **Facturas**, consulta el número secuencial, el pago, los importes y el consumo de inventario. Solo administración puede anular con motivo y devolver las cantidades originales. Las bases del VibeThon (páginas 2 a 4) exigen persistencia en Turso, pago simulado y comprobantes internos con datos ficticios, sin conexión al SRI.

### Fotos y videos de productos

En **Catálogo → Nuevo producto** o **Editar**, el administrador puede elegir material de la galería o subir una foto y un video. La foto es obligatoria. Para retirar un clip de la ficha, elige **Sin video**. Revisa la vista previa, completa la receta y pulsa **Guardar cambios**.

- Fotos JPG, PNG o WebP de hasta 15 MB. El navegador las convierte a WebP con un máximo de 1600 píxeles por lado. Los videos deben ser MP4 con H.264 de hasta 3 MB.
- La beta comparte un cupo de 24 archivos distintos entre administradores. Los archivos idénticos se reutilizan. Cambiar una ficha conserva el archivo en la galería. Las cargas pueden persistir aunque luego falle la validación de la receta.
- Usa exclusivamente material autorizado para publicación. Los archivos son públicos aunque el producto esté inactivo. El servidor guarda las referencias en Turso y el contenido en Vercel Blob. En desarrollo local se usa `.data/subidas`.

## Demostración y pitch

El recorrido de «La última copa» sigue un pedido para retirar en Ibarra. Se grabó sobre la web publicada en Vercel. El pago es simulado y Turso conserva el resultado.

### Pedido 000017

Para revisar lo que se ve en el video, entra a [Gestión](https://la-rosinelda-vibethon-2026.vercel.app/gestion) con la cuenta **caja**, abre **Facturas** y busca **000017**. Abre el comprobante y despliega **Insumos descontados del inventario**. Puedes consultar el resultado sin volver a cobrar ni modificar el inventario.

[![El pago aprobado se vincula a una venta de 4,30 dólares, al comprobante 000017 y a su retiro. La receta determina la salida de un cono, tres bolas y 20 ml de salsa.](docs/recorrido-pedido.png)](docs/recorrido-pedido.png)

| Momento del video | Qué comprobar |
| --- | --- |
| 0:18–0:54 | El problema de la última copa, el alta de un producto en borrador y el resumen del día. |
| 0:54–1:23 | Cambio de copa, acercamiento al video y catálogo en móvil y escritorio. |
| 1:23–2:00 | Nela recomienda según el presupuesto. Promociones y funcionamiento local del asistente. |
| 2:00–2:18 | [Crear el helado](https://la-rosinelda-vibethon-2026.vercel.app/catalogo#crear-helado) con chocolate, fresa, chocolate y salsa. Total de **USD 4,30 con IVA**. |
| 2:18–2:41 | Rechazo con la tarjeta B, uso de IA en pruebas y aprobación con la tarjeta A. Una sola venta. |
| 2:41–2:53 | Acceso del equipo, retiros y aviso al cliente. |
| 2:53–3:16 | Vercel, Turso y relaciones del [modelo de datos](#mapa-de-la-base-de-datos). |
| 3:16–3:26 | Qué pasa al vender la última copa. |
| 3:26–3:39 | Factura 000017, importes en centavos y salida de **1 cono, 3 bolas y 20 ml de salsa**. |
| 3:39–3:49 | Entrega del pedido y comparación del precio promocional en la web y en caja. |
| 3:49–3:59 | [Visítanos](https://la-rosinelda-vibethon-2026.vercel.app/visitanos) y QR del creador. |

La beta es compartida. Los precios, el inventario y el resumen del día pueden cambiar con otras pruebas. El comprobante conserva los valores de la venta original.

### Guardar una factura sin conexión

- **Cliente.** Tras aprobar el pago, pulsa **Descargar factura PDF**. Para recuperarla en el mismo navegador, abre **Mi pedido → Mis pedidos** y elige el pedido.
- **Caja y administración.** Abre **Facturas**, busca el comprobante y elige **Descargar factura PDF** o **Imprimir**.
- **Prueba sin red.** Abre la factura 000017 con conexión, desconecta el navegador y descarga el PDF. Comprueba el total de USD 4,30 y los USD 0,56 de IVA en el QR.

La aplicación usa pdf-lib en el dispositivo. Una vez cargada la factura, puedes descargarla desde esa pestaña aunque pierdas la conexión. El PDF guardado se abre sin internet. Para recuperar datos después de recargar la web o comprobar una anulación posterior necesitas conexión. Los comprobantes son internos, de demostración y sin validez tributaria.

### Contacto y horarios

[Visítanos](https://la-rosinelda-vibethon-2026.vercel.app/visitanos#contacto), el pie de página y Nela consultan la misma ficha en Turso. El teléfono procede de [Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148). El [horario de referencia](https://es.restaurantguru.com/Rosinelda-Ibarra) se identifica como orientativo para que el visitante pueda confirmarlo antes de ir.

## Probar en local

Se necesita Node.js 24 y npm. Para reproducir la versión de Vercel en el equipo local, ejecutar estos comandos.

```sh
npm ci
npm run prototipo
```

Abrir [el inicio](http://127.0.0.1:4175/), [la carta](http://127.0.0.1:4175/catalogo) o [el acceso del equipo](http://127.0.0.1:4175/gestion). En Inicio, subir y bajar recorre la página libremente. Arrastrar la copa a la izquierda o derecha cambia el producto. Las flechas, los nombres y las fotos laterales también permiten elegir. Para ver el video de la copa seleccionada, deslizar el botón amarillo de la barra inferior o pulsar la barra. También funciona tocar la copa central o usar Mayús + rueda. El desplazamiento horizontal del panel táctil cambia de copa sobre la foto y controla el acercamiento sobre la barra. Volver al punto de partida antes de soltar cancela el gesto. Desde el video, un arrastre horizontal, «Volver a las copas» o Escape devuelven al carrusel. Las flechas permiten cambiar de copa también dentro del video. Con movimiento reducido o ahorro de datos la reproducción es manual.

En el catálogo, desliza el dedo sobre una foto con video. El avance sigue en silencio al levantar el dedo y vuelve a la foto al terminar, al tocar fuera o al iniciar otro video. Puedes seguir desplazando la página. Un toque breve abre la ficha. Con el ratón, el avance se detiene al retirar el puntero. El botón «Video» abre el reproductor con controles.

**Credenciales del jurado para la instalación local.** Este entorno crea su propia base y permite repetir el recorrido con los dos roles. Las cuentas de producción usan claves independientes. El botón del ojo muestra u oculta la contraseña. Al enviar el formulario o cambiar de pestaña, la contraseña vuelve a ocultarse.

| Cuenta local | Contraseña local | Acceso |
| --- | --- | --- |
| `admin` | `DemoAdmin26!` | Venta, consulta y administración de productos, recetas, promociones, IVA y stock. Puede anular comprobantes. |
| `caja` | `DemoCaja26!` | Venta y consulta del catálogo, inventario, resumen y comprobantes. |

El servidor local guarda los datos en `.data/parallax.db`. Cerrar el servidor antes de repetir la semilla sobre ese archivo. La semilla conserva ventas y existencias previas. Para probar cambios de manera aislada, ejecutar `npm test`, que abre una base en memoria. `npm run build` genera la versión estática en `dist/`. Las rutas API necesitan el servidor local o las funciones de Vercel.

### Pruebas automáticas

Con Node 24 y las dependencias instaladas, ejecutar `npx playwright install chromium` una vez y después `npm run verificar`. Para repetir solo los recorridos en navegador, usar `npm run test:ui`. Se sirven las mismas pantallas que en la publicación, con inventario de prueba en memoria y sin acceso a la base de producción.

[Verificar Rosinelda](https://github.com/JULINHO-22/la-rosinelda-vibethon-2026/actions/workflows/verificar.yml) ejecuta las pruebas y la compilación en cambios de código de `main`, solicitudes de incorporación y ejecuciones manuales. El flujo tiene permisos de lectura. Una prueba fallida indica el recorrido que se debe investigar. El agente de desarrollo reproduce el error, corrige el código y repite las pruebas durante una sesión de trabajo.

Los recorridos de Playwright incluyen móvil emulado y escritorio, agotamiento del cono al pagar, cambio a vasito, rechazo, doble pulsación, sellos, pago parcial y persistencia al recargar. En el chat comprueban el contenido de las llamadas a la tienda y bloquean conexiones externas.

La versión local y la publicada incluyen dos ofertas de demostración. Banana Split pasa de USD 4,75 a USD 3,80 con el 20 % y Copa Tropical de USD 4,25 a USD 3,83 con el 10 %. Se pueden editar o desactivar en Gestión → Promociones. El importe con descuento se calcula en la API y se vuelve a comprobar al cobrar. El administrador puede cambiar la tasa de IVA sin alterar el precio final.

### Pedido anticipado para retirar

1. En [Crea tu helado](http://127.0.0.1:4175/catalogo#crear-helado), añadir un cono de tres bolas con salsa. Añadir una Copa Tropical desde la carta. En **Mi pedido**, seleccionar ambas líneas y comprobar USD 8,13 con IVA. También se puede pedir desde la ficha y escribir las unidades antes de simular el pago.
2. Elegir **Pedir para retirar** y 15, 30 o 60 minutos de espera simulada. La tarjeta B rechaza el intento sin crear una venta. La tarjeta A aprueba la simulación y genera un comprobante y un código de retiro de seis dígitos. Sin datos personales, cobros ni encargos reales.
3. Abrir **Gestión → Retiros** con caja o administración. Revisar la hora y los sabores. Marcar el pedido como listo. El cliente puede consultar el estado y el código en **Mi pedido → Mis pedidos** desde el navegador donde pagó. Al abrir el detalle, la aplicación consulta el estado cada 6,5 segundos mientras la pestaña está visible. **Consultar estado** solicita otra lectura. Solo caja o administración pueden marcar un retiro como listo o entregado. Se guardan referencias de los últimos diez pedidos.
4. Elegir **Entregar pedido**, ingresar el código que muestra el cliente y confirmar. El personal no ve el código en su lista. La aplicación evita la doble entrega. El administrador puede anular el comprobante con un motivo y restituir las existencias.

En **Mi pedido** y al preparar el retiro, los botones y el campo numérico controlan las unidades de cada producto. Cada cono o vasito admite de una a tres bolas. `POST /api/tienda?op=availability` valida la selección completa con las recetas, las existencias compartidas, el posible regalo y el máximo de 99 unidades por producto de caja. Cada máximo supone que el resto del pedido se mantiene. Si hay que reducir varias cantidades, se puede aceptar el ajuste propuesto o editar cada línea. Cuando falta un producto se puede desmarcar en **Mi pedido**. Consultar no reserva existencias. La operación de pago vuelve a validar la disponibilidad dentro de la transacción.

### Explorar la carta

- En **Visítanos**, deslizar las fotos o usar las flechas. Pulsar la foto o el nombre para abrir la ficha con el precio de demostración. **Desayuno** enlaza a los demás productos de Cafetería.
- Buscar «paletas» o «helados de palo» para ver la misma ficha. El material disponible no confirma los sabores de paletas. La selección de sabores corresponde a conos y vasitos.
- Probar con Nela «No quiero las copas» y después «Dime qué más opciones». El asistente usa el catálogo activo y conserva las exclusiones en la conversación actual. **Reiniciar conversación** borra esas preferencias. El reconocimiento de intenciones es local y tiene límites ante frases complejas.
- Preguntar «¿Cuánto cuestan tres paletas?», «¿Y si llevo dos?» y «¿Hay stock?». Para pasar la cantidad a la bolsa, pulsar **Añadir 2 al pedido**. Se vuelve a validar la disponibilidad al pagar.

### Sabores, sellos y ventas

Cada sabor tiene su propia ficha en **Gestión → Catálogo → Sabores del helado**. El administrador elige nombre, color, estado, categoría, fotografía de la galería y precio por bola con IVA. La foto y la categoría se heredan de la presentación base cuando se dejan sin personalizar. El precio mínimo es el de una bola base. Si el administrador fija un precio mayor, se conserva la diferencia en centavos por bola, incluso si después cambia la base. El menú y la caja reflejan el nuevo valor.

Ese extra se cuenta una vez por bola elegida, incluida la primera del cono. El servidor verifica el precio vigente al cobrar y registra el nombre y el extra en el comprobante. El extra nunca descuenta otra bola de inventario. Para cambiar el precio de todas las bolas manteniendo esas diferencias, edita la presentación base. La receta de cada bola y de cada cono debe incluir exactamente una bola de helado. El cono requiere también su envase. Si se desactiva la cobertura, el creador sigue ofreciendo las presentaciones disponibles.

- Desde **Gestión → Catálogo** el administrador crea, edita y desactiva sabores. La carta, el creador, Nela y la caja reciben la lista desde Turso. La caja comprueba la revisión cada 800 ms cuando está activa. También se avisa entre pestañas y se revalidan precios y existencias al cobrar.
- En **Mi pedido → Mis sellos**, crear una tarjeta anónima o vincular la que se usó en la caja. Una compra aprobada con tarjeta de sellos suma un sello, independientemente del medio de pago. Con nueve sellos, el próximo pago aprobado completa los diez y permite incluir un helado de una bola gratis en ese mismo pedido. Si se pospone el canje, los sellos se conservan. El canje consume inventario y aparece como descuento. Al anular se compensan el sello y el canje. El código se conserva en el navegador del visitante y la base guarda su huella. Para probarlo en local, ejecutar `node --test tests/club.test.mjs`.
- En **Caja**, añadir una copa y abrir **Sabores** para registrar las bolas elegidas. Los helados personalizados de la web registran automáticamente sus sabores. El gráfico de **Resumen** cuenta las bolas identificadas en ventas vigentes de hoy. El gráfico horario agrupa el importe de las ventas según la hora de Ibarra.
- **Helado del día** destaca el sabor activo más vendido hoy o, si aún no hay datos suficientes, el de los últimos siete días. Sin sabores identificados, usa un helado o una copa con ventas y existencias. Si ninguno cumple, el destacado se oculta. El sitio público no muestra cifras de caja.
- **Inventario** propone compras solo al llegar al mínimo. La cantidad sugerida repone hasta el mínimo más una reserva equivalente al mayor entre una unidad, el mínimo y dos días del consumo semanal promedio. Administración revisa y confirma la entrada.
- **Facturas** incluye un QR imprimible generado en el servidor con `qrcode-generator`. Contiene un resumen de prueba con número, fecha, IVA, total y estado de emisión. No contiene datos del cliente ni códigos de tarjeta o retiro. Para conocer el estado actualizado de un documento impreso, consultarlo en Gestión.

## Prueba alternativa de caja

Para ensayar otra venta y su anulación, usa la instalación local con los precios y el IVA iniciales. El pedido web y la venta de mostrador son operaciones independientes.

1. Abrir la ficha de la **Copa Tropical**, cambiar de foto y entrar a su video. Añadir el producto y abrir **Mi pedido**.
2. En otra pestaña, entrar a **Gestión → Caja** y añadir dos **Copas Rosinelda** a USD 4,50. En **Sabores**, registrar las seis bolas elegidas. Aplicar USD 0,25 de descuento sobre USD 9,00. El total es **USD 8,75**, compuesto por USD 7,61 de base y USD 1,14 de IVA incluido al 15 %.
3. En **Cobrar**, elegir **Tarjeta → Prueba B**. El intento queda rechazado y el pedido sigue abierto. Elegir **Efectivo** e ingresar USD 15,00. El vuelto es **USD 6,25**. Se puede dejar «Consumidor final» o escribir un nombre de prueba para generar una cédula o RUC ficticios. Verificar el comprobante e imprimirlo.
4. Consultar **Resumen** e **Inventario**. La venta consume seis bolas de helado, 240 g de fruta y 50 g de frutilla. Como administrador, anular el comprobante con un motivo y comprobar la restitución de los mismos insumos.
5. Como administrador, editar el precio de un producto o el contenido de una promoción. Abrir la página pública correspondiente y comprobar el nuevo valor. Los datos de caja y del escaparate proceden de las mismas tablas.

El panel de gestión muestra un resumen por medio de pago y un gráfico de unidades por producto, con los valores exactos al lado de cada barra. El comprobante **000001** corresponde al recorrido antiguo de producción, cuando todavía se añadía el IVA al subtotal. Conserva sus importes originales. Si falta el RUC de prueba en un comprobante antiguo, se muestra el único emisor registrado en la base, sin modificar la venta. Puede consultarse por número en Gestión → Facturas. Allí se ve el consumo de los tres insumos. Las ventas posteriores generan su propio comprobante. Los importes, recetas, promociones, cantidades disponibles, pagos y comprobantes son de demostración. Usar datos ficticios. El sitio de visita enlaza la ficha pública de la heladería. [Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148)

## Tecnología y datos

Frontend responsivo en HTML, CSS y JavaScript. API propia en Node.js, Turso embebido en desarrollo, cliente Turso serverless en producción y medios de la carta en el almacén público de Vercel Blob. Las credenciales de sesión se validan en el servidor.

## Mapa de la base de datos

Empieza en **Ventas**, en el centro. Cada flecha va desde una tabla hacia la que guarda una referencia a ella. El esquema inicializado incluye **26 tablas y 25 relaciones**. Se muestran las claves y los campos principales. El diagrama del [pedido 000017](#pedido-000017) explica el proceso de compra y el siguiente muestra las conexiones entre tablas.

[![Modelo relacional de Rosinelda en Turso. En el centro está Ventas. Sus relaciones conectan pagos, factura, retiro, productos, sabores e inventario.](docs/modelo-datos.png)](docs/modelo-datos.png)

[Ampliar el PNG](docs/modelo-datos.png) · [Abrir el SVG vectorial](docs/modelo-datos.svg) · [Esquema SQL](scripts/schema.sql) · [Tablas del local](scripts/contacto.mjs) · [Inicialización](scripts/seed.mjs)

### Por qué se guardan por separado

- **Pagos y ventas.** Cada intento queda en `payments`. Si se rechaza, su campo `sale` queda vacío. Si se aprueba, apunta a una venta en `sales`. Esto permite explicar dos intentos y un solo cobro.
- **Factura y entrega.** `invoices` conserva el número de comprobante y la referencia única a la venta. Para pedidos web, `pickups` enlaza con ese comprobante a través de `sale`. El equipo puede pasar de preparación a entrega sin generar otra factura.
- **Productos y sabores.** `sale_lines` guarda los artículos y precios. `sale_flavors` y `sale_flavor_details` conservan las cantidades, nombres y recargos de cada sabor. Editar la carta después mantiene intacto el historial.
- **Recetas e inventario.** `recipes` asocia cada producto con cantidades de insumos de `supplies`. La venta registra las salidas en `movements`. Si se anula, se devuelven las cantidades que salieron en su momento.
- **Responsabilidad del equipo.** `users` identifica quién registró el movimiento, quién entregó el pedido y quién anuló un comprobante cuando corresponde. Las sesiones del equipo se guardan en `sessions`.
- **Configuración.** `settings`, `media`, `catalog_revision` y `seed_changes` no tienen claves foráneas. La última registra cambios de inicialización para evitar repetirlos.

<details>
<summary>Consultar las relaciones en Mermaid</summary>

```mermaid
erDiagram
    users ||--o{ sessions : inicia
    users ||--o{ sales : registra
    users ||--o{ payments : intenta
    users o|--o{ invoices : anula
    users o|--o{ pickups : entrega
    users ||--o{ movements : registra
    products ||--o{ gallery : muestra
    products ||--o{ recipes : requiere
    supplies ||--o{ recipes : integra
    products ||--o{ promotions : destaca
    products ||--o{ sale_lines : origina
    sales ||--|{ sale_lines : contiene
    sales o|--|| payments : aprueba
    sales ||--|| invoices : genera
    invoices ||--o| invoice_demo : identifica
    invoices ||--o| pickups : retiro
    invoices ||--o| loyalty_events : acumula
    sales ||--o{ sale_flavors : detalla
    flavors ||--o{ sale_flavors : identifica
    flavors ||--o| flavor_options : personaliza
    sale_flavors ||--o| sale_flavor_details : conserva
    store_contact ||--|| store_profile : presenta
    promotions ||--o| promotion_discounts : descuenta
    supplies ||--o{ movements : cambia
    sales o|--o{ movements : causa
    settings
    media
    catalog_revision
    seed_changes
```

</details>

### Integridad y mantenimiento

`settings` guarda el IVA y `media` relaciona nombres de archivo con sus URL en Blob. Una aprobación guarda venta, líneas, pago, comprobante y salidas de inventario en una sola transacción. Las líneas conservan nombre y precio de venta. Cada intento tiene un identificador que permite reintentar sin duplicar el cobro. La anulación usa los movimientos originales aunque luego se edite la receta. [Esquema SQL](scripts/schema.sql) · [Operaciones de tienda](lib/shop.mjs) · [Pruebas](tests/venta.test.mjs)

`promotion_discounts` guarda el porcentaje por oferta. `catalog_revision` permite a las cajas abiertas detectar cambios de precio entre dispositivos. `invoice_demo` conserva las identificaciones ficticias generadas para comprobantes nuevos. Antes de desplegar sobre una base existente hay que aplicar la inicialización actualizada mediante `scripts/seed.mjs` en el entorno correspondiente. Para añadir las dos ofertas de demostración a una instalación nueva, pasar la opción `--ofertas-demo`. Repetir la carga respeta los cambios hechos desde Gestión. `pickups` guarda la hora, el estado y el detalle del retiro asociado al comprobante. `web` es un identificador contable interno y carece de acceso al panel.

La ficha pública del local vive en `store_contact`. La instalación inicial la carga con el resto de los datos. Para actualizar una instalación anterior basta cargar las variables de la base de destino y ejecutar `node scripts/contacto.mjs`. El proceso crea la ficha si falta y conserva los datos existentes. El pie de página, la ayuda ilustrada de Nela y Visítanos usan el mismo contacto. La dirección y la ciudad de Turso determinan si se muestra el mapa de Ibarra. Google Maps solo se abre si la persona pulsa el enlace de indicaciones. [Migración de contacto](scripts/contacto.mjs) · [Visítanos](https://la-rosinelda-vibethon-2026.vercel.app/visitanos#mapa)

### Mapa de Ibarra

La ubicación del marcador corresponde al punto de [Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148) para la heladería. La vista cubre unos 2,96 km por lado. Incluye calles, parques y referencias del centro de Ibarra. El mapa usa una copia local de la cartografía y no ofrece tráfico ni rutas en tiempo real. Si cambia la dirección o no se puede cargar el plano, se mantiene la ficha con el enlace de indicaciones.

Datos de calles y lugares © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), disponibles bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). El [extracto vectorial adaptado](catalogo/assets/ibarra.json) conserva esa licencia. Se filtraron y proyectaron las geometrías en metros respecto al local, se normalizaron algunos nombres y se excluyeron los datos de editores. Para regenerarlo, guarda el [extracto XML de Ibarra](https://api.openstreetmap.org/api/0.6/map?bbox=-78.136,0.329,-78.106,0.357) como `ibarra.osm` fuera del repositorio y ejecuta `python scripts/mapa_ibarra.py ruta/al/ibarra.osm` con Python 3.10 o posterior. La aplicación y la compilación usan el archivo ya generado.

## Marca y uso de IA

Nela usa un [clasificador local de intenciones](prototipo/modelo-nela.js) y [reglas de conversación](prototipo/asesor.js). El navegador ajusta una regresión logística con frases de ejemplo del proyecto. Las conversaciones se mantienen en la página y se descartan al reiniciar el chat o recargar. El modelo puede interpretar una frase de forma incorrecta. Las [operaciones de la carta](prototipo/consultas-nela.js) calculan los valores en centavos usando los precios finales del backend. Para consultar existencias, se envían a la tienda solo las líneas de productos, con su identificador o combinación, precio y cantidad. Nela carece de acceso a las operaciones de pago, los pedidos privados y la administración.

El logotipo se conserva en el SVG entregado por el participante. La paleta, los controles y las dos interfaces siguen la guía visual recibida el 11 de diciembre. El prototipo de esta máquina sirve Myriad Pro Bold desde `.data/MyriadPro-Bold.otf`. Para reproducirlo con el archivo entregado, copiarlo a esa ruta y arrancar el servidor. La publicación usa Myriad Pro Bold cuando está instalada en el dispositivo y Open Sans Bold como respaldo incluido. El OTF queda fuera del repositorio y del build mientras se confirma el permiso de distribución web. [SVG original](catalogo/assets/rosinelda_logo_Color.svg) · [Estilos de marca](catalogo/marca.css) · [Licencia de Open Sans](catalogo/assets/open-sans-LICENSE.txt) La [mascota de Nela](catalogo/assets/nela-mascota.webp) es una ilustración original generada con IA para el asistente del prototipo. La marca oficial de la heladería se conserva por separado. La página enlaza a [Facebook de Rosinelda](https://www.facebook.com/rosineldaec) según [Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148). El participante proporcionó el [Instagram de Rosinelda](https://www.instagram.com/rosinelda_ec/). Los enlaces se leen de Turso y aparecen en Visítanos y en el pie de página.

Las 21 fichas públicas y los 20 clips se prepararon a partir de fotos y videos compartidos para el reto. La portada combina tres recortes transparentes de las fotos originales, de 780 × 1150 px, con tres montajes de dos planos reales, recortados a 1056 × 1040 px y exportados a 30 fps. Los tres destacados de la cabecera de la carta cambian al seleccionar una categoría y dan acceso a las fichas. Seis tarjetas permiten recorrer fotos alternativas. La portada ilustrada «El placer de saborear» se ve completa en Visítanos y enlaza sus seis productos con la carta. La versión ampliable conserva los 3417 × 1300 px del original del Drive. Los 20 clips se exportaron a 1920 × 1080 desde el video de origen. Las fotografías de categoría, las frutas de Promociones y los carteles de Visítanos también son del Drive. La composición de la copa en el acceso de gestión fue adaptada con ImageGen a partir de una foto original. Codex se usó para implementar la interfaz y el backend, organizar los medios y preparar las pruebas. Los guiones de venta verifican totales y movimientos en la base. [Material de Rosinelda](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa)

## Publicación y comprobación

La instalación nueva usa la semilla. Para actualizar una tienda de la versión anterior, cargar en la terminal privada las variables de Turso de la base de destino y ejecutar estos dos comandos **antes** de desplegar el nuevo backend.

```sh
node scripts/contacto.mjs --perfil
node scripts/variantes.mjs
```

Las migraciones se pueden repetir. Añaden el perfil del local, las opciones comerciales del sabor y los importes históricos por sabor. Respetan ventas, existencias, usuarios y precios anteriores. La vista de facturación suma los importes de las líneas de producto y los extras de las bolas seleccionadas. En SQL, para conciliar un subtotal se suman por venta `sale_lines.qty * sale_lines.price` y `sale_flavors.qty * sale_flavor_details.adjustment` por separado antes de combinar ambos resultados.

1. Asociar un proyecto de Vercel, una base Turso y un store público de Vercel Blob a la entrega. Configurar `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` para el servidor y el build. El proceso de carga de medios también requiere `BLOB_READ_WRITE_TOKEN`. [Nombres de las variables](.env.example)
2. En la terminal de aprovisionamiento, definir también `ROSINELDA_ADMIN_PASSWORD` y `ROSINELDA_CASHIER_PASSWORD` con dos claves privadas distintas. Para habilitar los pedidos simulados, definir también `ROSINELDA_RETIROS=demo` tanto al inicializar como en el servidor. Al omitirla se desactivan los pedidos desde la web. Ejecutar `npm run seed -- --ofertas-demo` y `npm run media`. La carga registra las URLs en Turso y reconoce archivos ya subidos por su contenido.
3. Desplegar con la configuración incluida. El build de Vercel comprueba las referencias a Blob y el backend consulta Turso Cloud. [Configuración de Vercel](vercel.json)
4. Repetir el recorrido anterior en la URL pública. Comprobar los enlaces desde una ventana sin sesión y grabar el video sobre el despliegue verificado.

Para rotar las claves del panel, cargar las variables de la base de destino y las dos claves nuevas en la terminal y ejecutar `node scripts/accesos.mjs`. El script invalida las sesiones de las cuentas cambiadas y conserva las ventas y existencias.

El estado verificado, el calendario y los entregables del concurso están en [PROYECTO.md](PROYECTO.md).
