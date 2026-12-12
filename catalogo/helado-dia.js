import { $ } from "./shared.js";
import { abrirFicha } from "./catalogo.js";
import { dibujarMuestra } from "./dibujo.js";
import { copasConEscena } from "./portadas-medios.js";

export function heladoDelDia(data, src) {
  const pick = data.dailyPick;
  if (!pick || document.body.dataset.view !== "catalogo") return;
  const sabor = pick.kind === "flavor";
  const elegido = (sabor ? data.flavors : data.products).find((p) => p.id === pick.id);
  if (!elegido) return;
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "helado-dia";
  boton.setAttribute("aria-haspopup", "dialog");
  boton.innerHTML = `<span class="helado-dia-arte" aria-hidden="true"></span>
    <span class="helado-dia-titulo"><small>Helado del día</small><strong></strong></span>
    <span class="helado-dia-nota"></span>
    <span class="helado-dia-accion">${sabor ? "Crear con este sabor" : "Ver producto"}
      <svg aria-hidden="true" class="icon"><use href="#arrow"/></svg></span>`;
  $("strong", boton).textContent = elegido.title;
  $(".helado-dia-nota", boton).textContent =
    (sabor ? "El sabor" : "El helado") +
    " más pedido " +
    (pick.days === 1 ? "hoy" : "en los últimos 7 días");
  const arte = $(".helado-dia-arte", boton);
  if (sabor) {
    arte.innerHTML = dibujarMuestra(elegido.color);
    boton.dataset.crear = "";
    boton.dataset.sabor = elegido.id;
    boton.disabled = true;
  } else {
    const foto = new Image();
    foto.alt = "";
    const recorte = copasConEscena.includes(elegido.id);
    foto.className = recorte ? "dia-recorte" : "dia-foto";
    foto.src = src(recorte ? "recorte-" + elegido.id + ".webp" : elegido.image);
    arte.append(foto);
    boton.onclick = () => abrirFicha(elegido);
  }
  const lista = $(".catalog .products");
  lista.before(boton);
  // La búsqueda y los enlaces directos mantienen los resultados en primer plano.
  const filtro = $(".catalog .search input");
  const categoria = $(".catalog .page-heading");
  const vinculo = new URLSearchParams(location.search).has("producto");
  const actualizar = () => {
    boton.hidden =
      vinculo || !!filtro.value.trim() || !["Todos", undefined].includes(categoria.dataset.category);
  };
  actualizar();
  filtro.addEventListener("input", actualizar);
  new MutationObserver(actualizar).observe(categoria, {
    attributes: true,
    attributeFilter: ["data-category"],
  });
}
