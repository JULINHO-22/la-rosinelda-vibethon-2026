// El módulo de la tienda termina de preparar las fichas antes de montar las escenas.
import { path, data } from "./catalogo.js";
import { asset } from "./shared.js";
import { iniciarCarta } from "./carta.js";
import { iniciarOfertas } from "./ofertas.js";
import { iniciarLugar } from "./lugar.js";

const iniciar = { "/catalogo": iniciarCarta, "/promociones": iniciarOfertas, "/visitanos": iniciarLugar };
if (data) iniciar[path]?.(data, (nombre) => asset(data.media, nombre));
