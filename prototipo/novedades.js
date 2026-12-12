import "./publico.js";
import { data } from "./catalogo.js";
import { asset } from "./shared.js";
import { iniciarLista } from "./lista.js";
import { iniciarCarteles } from "./carteles.js";
import { iniciarAntojo } from "./antojo.js";
if (data) {
  const src = (nombre) => asset(data.media, nombre);
  iniciarLista(data);
  iniciarCarteles(data, src);
  iniciarAntojo(data, src);
}
