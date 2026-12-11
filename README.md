# La Rosinelda · VibeThon 2026

Aplicación de demostración para la heladería, frutería y cafetería de Ibarra. Los visitantes pueden explorar la carta, guardar favoritos y recorrer videos de los productos. Caja y administración comparten catálogo, precios, recetas e inventario a través de la misma API.

## Probar en local

Se necesita Node.js 24 y npm. En la raíz del repositorio, ejecutar en orden:

```sh
npm ci
npm run seed
npm start
```

Abrir [el inicio](http://127.0.0.1:4174/), [la carta con fotos y videos](http://127.0.0.1:4174/catalogo) o [el acceso del equipo](http://127.0.0.1:4174/gestion). La portada recorre fotografías originales de las copas. Al cambiar de escena entra el nombre de la copa y un hilo de crema recorre los bordes. El control de pausa detiene el recorrido y los trazos. Con movimiento reducido, el visitante elige cada imagen y los títulos aparecen directamente. Las tres categorías de inicio enlazan su filtro y los enlaces de producto señalan la tarjeta correspondiente. En la carta, el botón «Video» reproduce el clip en la propia tarjeta. La ficha reúne sus fotos y el mismo video. La rueda, el gesto vertical y la barra permiten elegir un momento.

| Cuenta de demostración | Contraseña | Acceso |
| --- | --- | --- |
| `admin` | `DemoAdmin26!` | Venta, consulta y administración de productos, recetas, promociones, IVA y stock. Puede anular comprobantes. |
| `caja` | `DemoCaja26!` | Venta y consulta del catálogo, inventario, resumen y comprobantes. |

El servidor local guarda los datos en `.data/rosinelda.db`. Cerrar el servidor antes de repetir la semilla sobre ese archivo. La semilla conserva ventas y existencias previas. Para probar cambios de manera aislada, ejecutar `npm test`, que abre una base en memoria. `npm run build` genera la versión estática en `dist/`. Las rutas API necesitan el servidor local o las funciones de Vercel.

## Recorrido reproducible para la demo

Con los precios e IVA iniciales, este recorrido permite contrastar lo que ve el cliente con los registros que deja una venta.

1. Abrir la ficha de la **Copa Tropical**, cambiar de foto y entrar a su video. Guardar el producto y volver a abrir Favoritos.
2. En otra pestaña, entrar a **Gestión → Caja** y añadir dos **Copas Rosinelda** a USD 4,50. Aplicar USD 0,25 de descuento. El subtotal es USD 9,00, el IVA del 15 % es USD 1,31 y el total es **USD 10,06**.
3. En **Cobrar**, elegir **Tarjeta → Prueba B**. El intento queda rechazado y el pedido sigue abierto. Elegir **Efectivo** e ingresar USD 15,00. El vuelto es **USD 4,94**. Abrir el comprobante numerado con su detalle.
4. Consultar **Resumen** e **Inventario**. La venta consume seis bolas de helado, 240 g de fruta y 50 g de frutilla. Como administrador, anular el comprobante con un motivo y comprobar la restitución de los mismos insumos.
5. Como administrador, editar el precio de un producto o el contenido de una promoción. Abrir la página pública correspondiente y comprobar el nuevo valor. Los datos de caja y del escaparate proceden de las mismas tablas.

Los importes, recetas, promociones, cantidades disponibles, pagos y comprobantes son de demostración. Usar datos ficticios. El sitio de visita enlaza la ficha pública de la heladería. [Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148)

## Tecnología y datos

Frontend responsivo en HTML, CSS y JavaScript. API propia en Node.js, Turso embebido en desarrollo, cliente Turso serverless para producción y medios de la carta en Vercel Blob al desplegar. Las credenciales de sesión se validan en el servidor.

```mermaid
erDiagram
    users ||--o{ sessions : inicia
    users ||--o{ sales : registra
    users ||--o{ payments : intenta
    products ||--o{ gallery : muestra
    products ||--o{ recipes : requiere
    supplies ||--o{ recipes : integra
    products ||--o{ promotions : destaca
    products ||--o{ sale_lines : origina
    sales ||--|{ sale_lines : contiene
    sales o|--|| payments : aprueba
    sales ||--|| invoices : genera
    supplies ||--o{ movements : cambia
    sales o|--o{ movements : causa
```

`settings` guarda el IVA y `media` relaciona nombres de archivo con sus URL en Blob. Una aprobación guarda venta, líneas, pago, comprobante y salidas de inventario en una sola transacción. Las líneas conservan nombre y precio de venta. Cada intento tiene un identificador que permite reintentar sin duplicar el cobro. La anulación usa los movimientos originales aunque luego se edite la receta. [Esquema SQL](scripts/schema.sql) · [Operaciones de tienda](lib/shop.mjs) · [Pruebas](tests/venta.test.mjs)

## Marca y uso de IA

El logotipo se conserva en el SVG entregado por el participante. La paleta, los controles y las dos interfaces siguen la guía visual recibida el 11 de diciembre. El prototipo de esta máquina sirve Myriad Pro Bold desde `.data/MyriadPro-Bold.otf`. Para reproducirlo con el archivo entregado, copiarlo a esa ruta y arrancar el servidor. La publicación usa Myriad Pro Bold cuando está instalada en el dispositivo y Open Sans Bold como respaldo incluido. El OTF queda fuera del repositorio y del build mientras se confirma el permiso de distribución web. [SVG original](catalogo/assets/rosinelda_logo_Color.svg) · [Estilos de marca](catalogo/marca.css) · [Licencia de Open Sans](catalogo/assets/open-sans-LICENSE.txt)

Las 21 fichas públicas y los 20 clips se prepararon a partir de fotos y videos compartidos para el reto. Las fotografías de portada proceden de originales de 6000 px y tienen encuadres propios para móvil y escritorio. Los 20 clips se exportaron a 1920 × 1080 desde el video de origen. Las fotografías de categoría, las frutas de Promociones y los carteles de Visítanos también son del Drive. La composición de la copa en el acceso de gestión fue adaptada con ImageGen a partir de una foto original. Codex se usó para implementar la interfaz y el backend, organizar los medios y preparar las pruebas. Los guiones de venta verifican totales y movimientos en la base. [Material de Rosinelda](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa)

## Publicación y comprobación

1. Asociar un proyecto de Vercel, una base Turso y un store público de Vercel Blob a la entrega. Configurar `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` para el servidor y el build. El proceso de carga de medios también requiere `BLOB_READ_WRITE_TOKEN`. [Nombres de las variables](.env.example)
2. Con las variables del destino disponibles, ejecutar `npm run seed` y `npm run media`. La carga registra las URLs en Turso y reconoce archivos ya subidos por su contenido.
3. Desplegar con la configuración incluida. El build de Vercel comprueba las referencias a Blob y el backend consulta Turso Cloud. [Configuración de Vercel](vercel.json)
4. Repetir el recorrido anterior en la URL pública. Comprobar los enlaces desde una ventana sin sesión y grabar el video sobre el despliegue verificado.

El estado verificado, el calendario y los entregables del concurso están en [PROYECTO.md](PROYECTO.md).
