# Skills y plan del catálogo de Rosinelda

11 de diciembre de 2026. Se instalaron diez skills en la carpeta personal de Codex y se verificaron sus archivos `SKILL.md`. También se verificaron las cinco skills locales indicadas abajo y que el CLI de Playwright responde. El usuario autorizó el prototipo y la verificación del catálogo está registrada en [PROYECTO.md](PROYECTO.md).

## Cuándo usar cada skill

| Momento | Skill | Estado y aplicación |
| --- | --- | --- |
| Dirección visual | `frontend-design` | Ya disponible. Define la jerarquía, tipografía y relación entre fotos, información comercial e interfaz. Parte del material de Rosinelda y del Vibe Pack. |
| Concepto y construcción | `frontend-app-builder` | Ya disponible. Lleva el concepto a las pantallas de catálogo móvil y escritorio y, después, a la interfaz de caja. |
| Composición del catálogo | `design-taste-frontend` | Nueva. Taste Skill ayuda a editar la composición y evitar que todas las secciones tengan la misma estructura. Se usa en portada y fichas destacadas. [Origen](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill) |
| Controles, filtros y estados | `ui-ux-pro-max` | Nueva. Se consulta al definir navegación, filtros, tipografía, interacción táctil y estados del catálogo y de caja. [Origen](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/95b29e8302d486bb41278b3e0d3602637d7e059a/.claude/skills/ui-ux-pro-max) |
| Secuencia principal al desplazar | `motionsites-web-builder` | Nueva. Se consulta al preparar la escena de video y los relevos entre imágenes. Usar las técnicas de movimiento con composición y material propios de Rosinelda. [Origen](https://github.com/Motionsites-AI/claude-skill/tree/a57e6d245ec4982fd804db5ac38711569bdfd094/plugins/motionsites-web-builder/skills/motionsites-web-builder) |
| Criterio de movimiento | `emil-design-eng` | Nueva. Se usa al decidir qué movimiento guía al usuario y cuál puede distraer. La escena principal admite una transición más visible, mientras que en caja la prioridad es responder al toque. [Origen](https://github.com/emilkowalski/skills/tree/8191efe18fc813cc77854c0b7dc10960d18130fa/skills/emil-design-eng) |
| Implementación de transiciones | `animate` y `web-animation-design` | `animate` es nueva, la segunda ya estaba disponible. Se usan al implementar las transiciones de producto, el cambio de categoría y el modo de movimiento reducido. [Skill animate](https://github.com/emilkowalski/skills/tree/8191efe18fc813cc77854c0b7dc10960d18130fa/skills/animate) |
| Revisión de movimiento | `review-animations` | Nueva. Se aplica con la escena ya funcionando para detectar saltos, movimientos redundantes y problemas al cambiar de dirección. [Origen](https://github.com/emilkowalski/skills/tree/8191efe18fc813cc77854c0b7dc10960d18130fa/skills/review-animations) |
| Crítica visual | `impeccable` | Nueva. Se aplica a la primera versión visible y de nuevo tras ajustar jerarquía, contraste y composición. [Origen](https://github.com/pbakaus/impeccable/tree/bc91dceb9443dfa14e8c2f4b1e50cfeb30a8d382/.agents/skills/impeccable) |
| Auditoría de interfaz | `web-design-guidelines` | Nueva. Se revisan teclado, foco, objetivos táctiles, etiquetas y estados de carga y error antes de cerrar el catálogo. [Origen](https://github.com/vercel-labs/agent-skills/tree/5a37a6329fbad3666c3207392a6a7c0110e92efb/skills/web-design-guidelines) |
| Prueba en navegador | `playwright` y `frontend-testing-debugging` | Ya disponibles. Playwright se usará para abrir el catálogo, desplazarse en ambas direcciones, capturar fotogramas y verificar filtros, tamaños de pantalla y movimiento reducido. La segunda skill orienta el diagnóstico. |
| Backend y despliegue | `turso-cloud` y `turso-db` | Nuevas. Usar `turso-cloud` al conectar Vercel con Turso, cargar datos y verificar lecturas y escrituras. Consultar `turso-db` cuando aplique el motor o SDK que se elija. [Origen](https://github.com/tursodatabase/agent-skills/tree/34ced52fd1bd32e802622126e299cfa886d68441/skills) |

Todas las fuentes externas se instalaron desde una revisión identificada. Las skills se incorporaron como carpetas de Codex. La versión del CLI de Playwright comprobada es 0.1.26.

## Material comprobado en Drive

El Drive contiene fotos exportadas organizadas en 20 carpetas de producto, artes fotográficos y clips. Se verificó una foto de Copa Rosinelda por nombre y dos montajes generales, uno horizontal y otro vertical. En las carpetas y documentos consultados no se identificó una carta completa con precios oficiales verificables. Usar nombres y visuales del material de marca, verificar los precios antes de publicarlos como reales y usar precios de demostración para el reto si hace falta. [Drive](https://drive.google.com/drive/folders/1WhP_0C_lXEAQc6H4IK0sZdtAuNAv_fCa) · [Fotos por producto](https://drive.google.com/drive/folders/1VqBwzw1PN-mx3BbcXeZL830ljrYWc_EK) · [Foto Copa Rosinelda](https://drive.google.com/file/d/1DYEBLzEEDlVFk4Aq2ZVpl4NkS4qbAFoF/view) · [Video horizontal](https://drive.google.com/file/d/1CqwgcIH3ZIoDhnNCe22eRhMB1BCWVW0R/view) · [Video vertical](https://drive.google.com/file/d/1Nz9qWWSrTUtmRWQiGmOpStkQFryJGro4/view)

## Dirección visual vigente

La portada usa el movimiento y la transición de fotos en alta resolución para mostrar las copas en su entorno real. La carta integra las fotos de 21 productos y 20 videos Full HD bajo demanda. Confirmar que la pausa y el movimiento reducido detienen el fondo y que los enlaces compartidos señalan la tarjeta sin abrir un diálogo. La interfaz usa el SVG entregado y la paleta de siete colores. Myriad Pro Bold se sirve en el prototipo local y Open Sans acompaña la versión distribuible. La guía de marca prevalece al elegir tipografía, color y uso del logotipo. [Guía entregada](<C:/Users/Usuario/Downloads/Guía visual · La Rosinelda.pdf>) · [Paleta implementada](catalogo/marca.css)

Usar Playwright después de cambios en las fichas, controles de video, autenticación o venta. Comprobar el gesto vertical en emulación táctil, la rueda en escritorio, la reproducción con movimiento reducido, la fuente renderizada, la aprobación y rechazo de pagos y los permisos por rol. Repetir en producción tras conectar Turso y Blob. [Estado y verificaciones](PROYECTO.md)
