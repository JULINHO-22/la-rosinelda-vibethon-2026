# Investigación para La Rosinelda

11 de diciembre de 2026. Investigación de referentes y herramientas para el VibeThon. Las reglas, la rúbrica y el estado oficial se mantienen en [PROYECTO.md](PROYECTO.md).

## Nela y la IA local

El 11 de diciembre de 2026 se evaluó la viabilidad y el 12 se incorporó la opción local. Los resultados de la prueba aislada de abajo corresponden al ensayo del día 11.

### Qué permiten las bases

La página 2 de las bases oficiales de VibeThon 2026 exige que la información operativa proceda de la base. La sección 4, página 3, indica que «La aplicación no consume APIs externas» y que «todos los datos provienen del backend propio del participante». Las páginas 4 y 5 piden explicar cómo se usó IA durante el desarrollo y permiten usar asistentes para construir el proyecto. Nela es un extra. Las bases no exigen un chat generativo ni autorizan por nombre un modelo concreto.

El [chat](prototipo/chat.js) invoca en el navegador un [clasificador de intenciones](prototipo/modelo-nela.js) y [reglas de conversación](prototipo/asesor.js). El [catálogo](catalogo/catalogo.js) llega de la [ruta de la tienda](api/tienda.js), que lee Turso. Las frases de ejemplo sirven para interpretar la pregunta. Los importes, productos, promociones y sabores se consultan en los datos de la carta. Un precio o una disponibilidad pueden cambiar después de abrir la página.

El 11 de diciembre, antes de integrar las consultas de inventario, probé ocho mensajes en la [carta publicada](https://la-rosinelda-vibethon-2026.vercel.app/catalogo) a 390 y 1440 px con Chrome y Playwright. Al cargar vi una petición de datos al propio dominio. En las dos conversaciones no observé solicitudes de datos, envío del mensaje de control ni conexiones de chat por WebSocket. Sí hubo cargas de imágenes de Vercel Blob, previsto en las bases. Tras cortar la conexión, Nela aún respondió una pregunta de precio con los datos ya cargados. La prueba cubre esas conversaciones y la versión revisada. La política de conexión de [Vercel](vercel.json) limita las conexiones de datos al mismo origen.

### Alternativas evaluadas

| Opción | Decisión y motivo |
| --- | --- |
| Clasificador pequeño en JavaScript y operaciones del proyecto | Preferida. Procesa español localmente, admite controles explícitos y funciona sin descargar un modelo grande. La [documentación sobre extracción de texto](https://scikit-learn.org/stable/modules/feature_extraction.html) explica las ventajas y límites de usar fragmentos de palabras para tolerar errores de escritura. |
| Modelo semántico multilingüe en el navegador | Candidato para un ensayo posterior. [Transformers.js](https://huggingface.co/docs/transformers.js/en/custom_usage) permite alojar el modelo y WebAssembly en el proyecto y desactivar modelos remotos. Habría que incluir también el tokenizador y comprobar las conexiones. Solo los pesos de [MiniLM multilingüe cuantizado](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/main/onnx) ocupan 118 MB. [Vercel](https://vercel.com/docs/limits) señala un límite de 100 MB para subir fuentes por CLI en Hobby. |
| Gemma 4 local | Existe una versión de móvil. [Google](https://gemma.ai/models/gemma-4/) estima 0,84 GB de memoria para los pesos de E2B móvil de texto con LiteRT-LM, aparte del contexto y del entorno. Es una estimación de memoria, no del archivo de descarga ni del rendimiento en el navegador. Evitar depender de este modelo para la demo móvil. |
| IA integrada en Chrome | La [Prompt API de Chrome](https://developer.chrome.com/docs/ai/prompt-api) depende del dispositivo y de la disponibilidad del modelo. No da cobertura uniforme a los clientes de la web. |
| Vercel AI Gateway o una API generativa en la nube | Descartados. [AI Gateway](https://vercel.com/docs/ai-gateway/models-and-providers/provider-options) dirige solicitudes a proveedores. Pasar por una ruta de la tienda mantendría esa dependencia. |

### Prueba aislada y límites

Entrené una regresión logística multiclase en JavaScript con 64 ejemplos escritos para el ensayo. Los pesos ocupan 16 736 bytes, sin contar vocabulario, corpus ni código. Se comprobaron ocho intenciones con cuatro frases de prueba por intención, distintas de las usadas para entrenar. Hubo 28 aciertos, dos solicitudes de aclaración y dos clasificaciones incorrectas. En seis preguntas fuera de esas intenciones, cuatro se asignaron indebidamente a una clase. Los resultados coincidieron en Node y en Chrome sin conexión a 390 y 1440 px emulados. Es un ensayo pequeño con frases propias. Mide clasificación, no calidad de respuesta, rendimiento de teléfonos físicos ni mejora relativa frente al chat actual. Los archivos experimentales quedan locales, fuera de Git y de Vercel. Se reproduce desde la raíz con `node output/nela-local/prueba.mjs`.

### Casos de la versión del 11 de diciembre

| Pregunta observada | Comportamiento anterior | Objetivo de la mejora |
| --- | --- | --- |
| ¿Cuánto pago por tres paletas? | Informa el precio de una. | Reconocer la cantidad y multiplicar en centavos. Con el catálogo consultado resultan $3,75 con IVA. |
| ¿Cuánto sale un cono de tres bolas con salsa? | Explica el desglose sin sumarlo. | Distinguir unidades y bolas. Sumar el cono con una bola, dos bolas adicionales y la salsa. El resultado de prueba fue $4,30. |
| ¿Les quedan ocho paletas? | Describe las paletas. | Consultar `availability` en la API propia con identificador, cantidad y precio. La consulta de solo lectura aceptó ocho y rechazó 99. Revalidar al pagar. |
| ¿Y si tengo solo tres dólares y medio? | No interpreta el presupuesto en palabras. | Convertir a 350 centavos y conservar las exclusiones del turno anterior. |
| ¿Qué es la tarjeta B? | Respuesta genérica. | Explicar el rechazo de prueba, que no se crea la venta y que se puede reintentar. |

### Implementación del 12 de diciembre

El clasificador local usa palabras y grupos de tres letras extraídos de un conjunto de ejemplos escritos para la tarea. Cuando el vocabulario conocido o la confianza son insuficientes, deja la decisión a las reglas y a las preguntas de aclaración. El chat puede equivocarse al interpretar español informal. Una consulta sobre alérgenos remite al local. El modelo carece de permisos para modificar la base de datos.

Los [cálculos](prototipo/consultas-nela.js) usan los datos del catálogo activo, incluidos los precios con promoción. La tienda comprueba existencias con `availability` y valida otra vez al pagar. Un clic explícito añade al pedido y la aprobación del pago sigue el flujo normal de la tienda. Las [pruebas de navegador](tests/ui/tienda.test.mjs) verifican el cuerpo de la consulta y la ausencia de envíos de la conversación. [Pruebas de interpretación](tests/asesor.test.mjs) · [Pruebas de operaciones](tests/consultas-nela.test.mjs)

## Investigación inicial

Diseñar el sitio como un escaparate de La Rosinelda y la caja como una mesa de trabajo táctil. Unificar ambas superficies con el SVG, los tres colores y la interacción del Vibe Pack. Usar las fotografías del negocio para que el sitio tenga una identidad reconocible. En caja, dar prioridad a cantidades, disponibilidad y total.

Para empezar bastan las skills locales de diseño, construcción frontend y pruebas. La mejor incorporación externa sería **Impeccable como crítica de una primera versión**, si queremos una revisión visual adicional. Para el backend, usar como fuente principal la documentación del cliente remoto de Turso y verificarlo con una venta de prueba desde Vercel.

## Skills y herramientas que pueden aportar

Se verificaron las skills de este entorno, el catálogo curado de OpenAI, GitHub y Skills.sh. Una skill agrega instrucciones y, a veces, scripts. La documentación del proveedor y una prueba real siguen siendo necesarias para confirmar el comportamiento.

| Skill o herramienta | Qué aporta a Rosinelda | Decisión propuesta |
| --- | --- | --- |
| `frontend-design` y `frontend-app-builder` (locales) | Definen una identidad basada en el negocio y llevan un concepto visual a una interfaz implementada y revisada por superficie. | Usarlas para el sitio público, la caja y el panel. |
| `imagegen` (disponible) | Permite explorar composiciones y recortes visuales antes de programar. | Trabajar con el material real del Drive para representar productos. Usar la generación para conceptos o fondos si aportan algo al diseño. |
| `web-animation-design` (local) | Ayuda a ajustar transiciones, respuesta a acciones y movimiento reducido. | Activarla al conocer la interacción que exige el Vibe Pack. |
| `frontend-testing-debugging` y `playwright` (locales) | Prueba recorridos, tamaños de pantalla y estados reales. Se puede añadir axe al conjunto de pruebas. | Verificar caja móvil, roles, factura, sincronización y sitio público. [Playwright y accesibilidad](https://playwright.dev/docs/accessibility-testing) · [axe-core](https://github.com/dequelabs/axe-core) |
| Impeccable | Añade crítica visual y auditoría de una interfaz concreta. Permite evaluar la jerarquía, el carácter y el acabado cuando ya hay algo visible. | Primera candidata externa. Revisar una versión de la portada y otra de caja. [Repositorio](https://github.com/pbakaus/impeccable) · [Documentación](https://impeccable.style/docs/) |
| `web-design-guidelines` de Vercel | Revisiones de teclado y foco, formularios, interacción táctil, tipografía, imágenes y rendimiento. | Segunda pasada de revisión cuando exista código de interfaz. Sus reglas también se pueden consultar como referencia. [Skill](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) · [Skills.sh](https://www.skills.sh/vercel-labs/agent-skills/web-design-guidelines) |
| `frontend-design` de Anthropic | Principios para escapar del estilo por defecto de interfaces generadas. | Referencia de contraste para evaluar el concepto. La skill local ya cubre el mismo momento del trabajo. [Origen](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) |
| UI/UX Pro Max | Catálogo consultable de estilos, tipografías, patrones y pautas para visualización. Su búsqueda local usa Python. | Útil para desempatar detalles de la interfaz o revisar opciones. La marca y el Vibe Pack dirigen el concepto. [Repositorio](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| Skill oficial de shadcn/ui | Orienta al agente en el uso de componentes, configuración y registros de shadcn. | Opción si usamos sus controles y diálogos; personalizar superficies y componentes para Rosinelda. [Skill y documentación](https://ui.shadcn.com/docs/skills) |
| `turso-db` oficial | Cubre sobre todo el motor Turso embebido y operaciones como sincronización, MVCC y búsquedas. Incluye referencias de SDK. | Consultar si se elige ese motor. Para este reto manda la documentación del cliente remoto correspondiente al motor real de la base. [Skill](https://github.com/tursodatabase/agent-skills/blob/main/skills/turso-db/SKILL.md) · [SDK TypeScript](https://docs.turso.tech/sdk/ts/reference) |
| Skills de Next.js y React de Vercel | Orientan en rendimiento y flujos del framework. El repositorio de Next documenta que `next-best-practices` pasó a las guías asociadas a la versión del framework. | Consultar según el stack elegido. Aplicar optimizaciones si las medidas muestran dónde hacen falta. [Next Skills](https://github.com/vercel-labs/next-skills) · [Colección de Vercel](https://github.com/vercel-labs/agent-skills) |
| `vercel-deploy` de OpenAI | Su script genera un despliegue reclamable. | Para la entrega conviene importar el repositorio al proyecto de Vercel de la persona que compite, con los entornos y el Blob vinculados a ese proyecto. [Skill](https://github.com/openai/skills/blob/main/skills/.curated/vercel-deploy/SKILL.md) · [Vercel para GitHub](https://vercel.com/docs/git/vercel-for-github) |
| `agent-browser` | Alternativa de comandos para navegar, capturar pantallas y explorar errores de UX. | Útil si surge una carencia específica del navegador o de Playwright. [Guía](https://github.com/vercel-labs/agent-browser/blob/main/docs/content/docs/skills.mdx) |
| Skills de Figma del catálogo curado | Convierten un diseño existente en componentes o reglas de implementación. | Solo aportan si el diseño se trabaja y revisa en Figma. Para un reto corto se puede definir y validar el concepto en el navegador. [Skill de implementación](https://github.com/openai/skills/blob/main/skills/.curated/figma-implement-design/SKILL.md) |

Se compararon candidatas y se consultaron sus fuentes públicas. La instalación posterior y el uso asignado a cada skill están en [SKILLS.md](SKILLS.md).

## Cómo operan las plataformas establecidas

| Plataforma | Patrón que documenta | Aplicación en La Rosinelda |
| --- | --- | --- |
| Square for Restaurants | La caja rápida reúne selección, modificadores, pago y recibo. Los grupos de modificadores controlan opciones y cantidades. | Productos de toque directo, confirmación visible y ticket siempre a mano. Considerar un selector de sabores o toppings si las recetas y el alcance lo permiten. [Guía de modificadores](https://js.squareup.com/help/us/en/article/5119-create-and-manage-item-modifiers) · [Demostraciones de cobro](https://squareup.com/us/en/square-university/pos-checkout) |
| Shopify POS | La cuadrícula de caja da acceso a productos y a acciones frecuentes como descuentos. La venta parte del carrito. | Dar prioridad a las categorías y productos que sí están en el catálogo. Total y acción «Cobrar» permanecen visibles en móvil. [Cuadrícula de caja](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/customize-pos/smart-grid-management/edit) · [Flujo de venta](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/process-sales-transaction) |
| Toast | Permite marcar artículos o modificadores agotados y bloquear pedidos. Documenta estados de disponibilidad y pantallas de toma de pedidos. | Mostrar «Agotado» o «Quedan 2 porciones» antes de agregar el producto. Revalidar disponibilidad al cobrar porque el pedido visible puede estar desactualizado. [Agotar un producto](https://support.toasttab.com/en/article/86-an-Item?language=en_US) · [Pantallas de pedido](https://support.toasttab.com/en/article/New-POS-Experience-Ordering-Screens) |
| Lightspeed Restaurant | Registra recetas por ingrediente, unidad y cantidad. Distingue preparación bajo pedido y producción por lotes. | Usar recetas por porción con unidades base coherentes. El administrador puede ver qué insumo está limitando una copa. [Guía de recetas](https://k-series-support.lightspeedhq.com/hc/en-us/articles/4407511552155-Creating-and-managing-recipes) |
| ERPNext | Su documentación pública muestra la factura generada desde el POS y el paso de impresión. | Tomar como referencia la salida directa de cobro a comprobante. Mantener una factura interna propia, consultable e imprimible. [Documentación de POS](https://github.com/frappe/erpnext_documentation/blob/master/erpnext_documentation/www/docs/v13/user/manual/en/accounts/point-of-sales.md) |

En YouTube se localizaron la [demostración oficial de caja rápida de Square](https://www.youtube.com/watch?v=Bd4hObdVXMo) y el [recorrido de inventario](https://www.youtube.com/watch?v=ytbLTwLK1XY). La revisión se basó en sus fichas indexadas y en los manuales de producto. La lectura directa del reproductor no estuvo disponible. Los patrones sirven de referencia para una interfaz propia.

## Referentes de marca y dirección visual

- **Lucciano’s** muestra cómo una heladería puede destacar una familia de productos con imágenes protagonistas, filtros claros y una ficha enfocada. Su caso incluye vistas móviles y de escritorio. Para Rosinelda, aplicar esa jerarquía a las copas reales, manteniendo un lenguaje visual propio. [Estudio /nk](https://www.nk.studio/work/luccianos) · [Communication Arts](https://www.commarts.com/webpicks/lucciano-s)
- **Chungo** lleva el producto a la primera línea del sitio y facilita encontrar sabores y locales. La aplicación para Rosinelda es que una persona vea qué puede pedir y dónde encontrar el local desde el comienzo. [Caso Chungo](https://gabrielbenitez.com.ar/us/project/chungo-rediseno-web-helado-artesanal)
- **Earnest Ice Cream** toma materiales y estilo del local físico como punto de partida para la web. Para Rosinelda, buscar cómo se presentan sus copas y cómo es su carta en el material oficial. La tradición de la marca debe aparecer en decisiones visibles de fotografía, composición y texto. [Caso Earnest](https://iilo.ca/work/earnest-ice-cream/) · [Manual Rosinelda](https://drive.google.com/file/d/1HRKvy0CevjEA2ZHj44ihW7dHMqspgb3-/view)
- **CHILL, en Cumbayá**, aplica un lenguaje gráfico local a empaques, comunicación y local físico. Sirve para estudiar coherencia entre soportes y como alternativa más expresiva para los acentos visuales. [Caso de HotBrands](https://hotbrands.global/en/portafolio/chill/)
- **TikTok for Business** documenta que Magnum Utopia introdujo la marca desde los primeros segundos con piezas breves y que Talenti articuló la promoción en torno a los ingredientes. Adaptación para el reto: abrir el sitio o el pitch con un producto reconocible y usar detalles de textura o ingredientes que existan en el Drive. Los videos del feed público no estuvieron accesibles desde la búsqueda. [Magnum Utopia](https://ads.tiktok.com/business/en-US/inspiration/magnum-utopia-flavor-launch-tiktok-case-study) · [Talenti](https://ads.tiktok.com/business/en-US/inspiration/talenti)

| Dirección por explorar | Descripción | Valor para la entrega |
| --- | --- | --- |
| **Carta de heladería contemporánea** | Una Copa Rosinelda protagonista, tipografía de rótulo, categorías que se recorren como una carta y fotos amplias agrupadas por familia. Botones claros para ver sabores y contacto. | Recomendada. Usa los archivos existentes, se distingue visualmente y funciona con una sola foto fuerte como punto de partida. |
| Archivo de tradición de Ibarra | Fotos, fecha de apertura y una narrativa breve del local. La historia acompaña al catálogo y al contacto. | Útil como sección corta si el material de marca basta para contarla con precisión. |
| Repostería en primer plano | Crops cerrados de postres, encuadres grandes y una transición ligada al cambio de categoría o producto. | Puede aportar un detalle memorable. Evaluar primero el peso de las fotos y cómo se ve con movimiento reducido. |

### Aplicación por pantalla

- **Sitio público.** Primera vista con una foto real de Copa Rosinelda, el nombre de la heladería y «Ver la carta». Priorizar la primera imagen y cargar las demás según se necesiten. Reservar espacio para fotos con proporción conocida. La categoría visible y el foco siempre deben quedar claros. [Fotos y videos oficiales](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa) · [Web Vitals](https://web.dev/articles/vitals)
- **Caja.** Búsqueda y categorías arriba. Ticket al costado en escritorio y barra fija con total y «Cobrar» en móvil. Un pago rechazado mantiene el pedido y explica cómo continuar. El detalle de porciones es opcional y se puede mostrar solo al acercarse al agotamiento. Botones de cantidad cómodos para el pulgar y estado comunicado con texto. [Referencia WCAG de tamaños táctiles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- **Gestión.** Ventas del día, cobros por medio y alertas accionables. Para el administrador, una alerta de insumo puede mostrar los productos afectados. Usar la paleta del Vibe Pack con contraste verificado. [Referencia WCAG de contraste](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- **Factura.** Usar la estructura de un ticket para lectura y una vista de impresión. Dar visibilidad al folio y al estado de anulación. Mostrar la interacción oficial del Vibe Pack donde cumpla una función real. La elección concreta depende del material del stream.

Una escena posible para la demo. La caja detecta que quedan dos porciones de Copa Rosinelda. El cajero cobra una, imprime el comprobante y la caja pasa a mostrar una porción. Al anular la factura con motivo, la disponibilidad vuelve a dos y la operación queda en el historial. Así una sola escena conecta diseño, inventario, cobro y consistencia de datos. Las cantidades pertenecen a un escenario de prueba.

## Base de datos y plataformas

**Stack candidato.** Next.js con TypeScript y Route Handlers es una forma de mantener sitio, gestión y API en el mismo proyecto. Su ventaja para el reto es disponer de un lugar común para roles, datos y despliegue. SQL parametrizado con migraciones versionadas permite leer el flujo de venta de principio a fin. Drizzle es válido si el equipo ya lo domina y se prueba que mantiene la misma semántica de transacciones. La elección del cliente depende del motor de la base remota. La referencia de Turso distingue `@libsql/client` para libSQL y `@tursodatabase/serverless` para el motor Turso. Para la primera prueba, libSQL con su cliente documentado y una transacción de escritura interactiva es un candidato concreto. [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers) · [SDK Turso](https://docs.turso.tech/sdk/ts/reference) · [Guía Drizzle](https://orm.drizzle.team/docs/sqlite/connect-turso)

**Venta de prueba.** Calcular precios, descuento e IVA en el servidor, agregar el consumo por insumo de todas las líneas y comprobar existencias dentro de la transacción. Registrar la aprobación, el comprobante y los movimientos como una sola operación. Usar un identificador único por intento para que reenviar la misma operación devuelva el resultado previo. Proteger el cierre del pedido dentro de la transacción para que dos intentos con identificadores distintos tampoco lo cobren dos veces. Tras rechazo, conservar el intento en la base y permitir otro pago en el mismo pedido. Guardar los movimientos originales de la venta para que una anulación devuelva las cantidades correctas aunque luego cambie la receta. Asegurar por restricciones de base que el folio es único y que las relaciones son válidas. [Transacciones del SDK](https://docs.turso.tech/sdk/ts/reference) · [Transacciones SQLite](https://www.sqlite.org/lang_transaction.html) · [Claves foráneas SQLite](https://www.sqlite.org/foreignkeys.html)

| Prueba técnica | Evidencia esperada |
| --- | --- |
| Aprobación con un producto de prueba | Se confirma una venta con un pago aprobado, una factura única y los movimientos exactos. El panel cuadra. |
| Tarjeta rechazada y segundo intento | El rechazo persiste. El pedido queda cobrable y el segundo intento aprobado puede cerrarlo. |
| Fallo antes de emitir la factura | La base conserva el estado anterior a la operación aprobada. |
| Dos cobros por la última porción | Solo una venta puede descontarla. El stock final queda en cero. |
| Reenvío de la misma solicitud | No se duplica la venta, factura ni descuento de insumos. |
| Anulación repetida después de editar la receta | Se restituye la cantidad registrada originalmente una sola vez y el panel refleja la anulación. |
| Administrador cambia precio y promoción | Se ve el dato actualizado en producción en la siguiente lectura de caja y escaparate. |
| Cajero intenta editar precio | El backend rechaza la operación y el registro permanece igual. |

**Vercel y Blob.** Vincular GitHub a Vercel y probar temprano las variables de entorno de producción, la conexión a Turso y la carga autenticada de una foto de prueba. En Turso basta guardar la URL y los datos de la imagen. La documentación de Blob marca 4,5 MB para el cuerpo de una solicitud que pasa por una Vercel Function; optimizar fotos antes de subir permite empezar con una ruta de servidor pequeña. Mantener claves exclusivamente en el servidor y validar el rol en cada operación de escritura. [Integración Turso–Vercel](https://docs.turso.tech/integrations/vercel) · [Entornos de Vercel](https://vercel.com/docs/environment-variables) · [Carga de imágenes en Blob](https://vercel.com/docs/vercel-blob/server-upload) · [Seguridad de datos en Next.js](https://nextjs.org/docs/app/guides/data-security)

## Fuentes aplicadas al prototipo

La ficha de turismo del municipio ubica a Rosinelda en Bartolomé García 345 y Av. Teodoro Gómez y registra su apertura en 1988, su teléfono y platos de cafetería. Se incorporaron los datos a Visítanos. Los precios y promociones de la app proceden de la semilla de demostración. [Rosinelda en Visit Ibarra](https://visitibarra.ec/servicios_detalle.php?id=148)

La guía visual entregada el 11 de diciembre especifica siete colores y Myriad Pro Bold para el texto. Las letras curvas están dentro del SVG. La referencia de color, la distinción respecto al Vibe Pack del concurso y el punto de reanudación figuran en [PROYECTO.md](PROYECTO.md).

### Origen de las nuevas imágenes del sitio público

- Portada. Fotografías originales de 6000 × 3368 px. Cada copa tiene un encuadre adaptado a escritorio y otro a móvil. Para la Tropical se eligieron dos tomas distintas. [Copa Rosinelda](https://drive.google.com/file/d/1DYEBLzEEDlVFk4Aq2ZVpl4NkS4qbAFoF/view) · [Tropical en escritorio](https://drive.google.com/file/d/11STqG2NS1aKnk0OlGv5ue4a2IB526TNl/view) · [Tropical en móvil](https://drive.google.com/file/d/1BLG9Vyiq8JyRL7UMpbASgaSmMXzrzyRF/view) · [Copa Amor](https://drive.google.com/file/d/1gbq0Ii_XFSSxJDvhYbpgAig_trBjQQG4/view)
- Entradas a la carta. Recortes de los artes de Banana Split, ensalada de frutas y mocaccino. Kiwi y frutilla en Promociones proceden de la lámina transparente de frutas. [Helados](https://drive.google.com/file/d/17u9iI4vdZ-0xj3sKFDssh5PrNE1reuWq/view) · [Frutería](https://drive.google.com/file/d/185uMVcj7J7EaNyAVzlmtDUcngoJ2m0ih/view) · [Cafetería](https://drive.google.com/file/d/1z51T9T9krMP1CwC_xbe1CJ20Vmgmh4yS/view) · [Frutas de la marca](https://drive.google.com/file/d/1CrJLpmWGXwzMErakFAbNWgFL3-szr5M8/view)
- Carteles de la casa. Visítanos muestra los artes completos enlazados a su producto. [Desayunos](https://drive.google.com/file/d/1uGg9u56U7OEZvGrrArEyqinHswVXVUG2/view) · [Copa Rosinelda](https://drive.google.com/file/d/1ryY5zYJAnkhEOJoObQN1q6jXaBc0bfZG/view) · [Duraznos con crema](https://drive.google.com/file/d/1X8Nj4jgs8UrtvBiF-eppANa9smUxb8M9/view)

## Selección de copas y carta en movimiento

Se consultaron las colecciones de Jeni’s y Häagen-Dazs para estudiar cómo se reconoce cada sabor por su propia fotografía y cómo se navegan familias de productos. En Rosinelda se aplicó a las tres miniaturas de portada y a una cabecera fotográfica de la carta que responde a sus filtros. Las imágenes y películas usadas en la aplicación provienen de Rosinelda. [Carta de Jeni’s](https://jenis.com/collections/all-flavors) · [Colección de Häagen-Dazs](https://www.haagen-dazs.co.uk/products/all-tubs)

La navegación directa sigue el patrón de controles de WAI. El visitante elige una copa concreta, puede manejar los botones con teclado y puede pausar el movimiento. Elegir otra copa cambia el contenido inmediatamente. [Controles de selección de WAI](https://www.w3.org/WAI/tutorials/carousels/controls/)
