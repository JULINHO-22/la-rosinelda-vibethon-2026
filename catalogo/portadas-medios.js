export const copasConEscena = ["copa-rosinelda", "copa-tropical", "copa-amor"];
export function nombreVistaPrevia(clip) {
  return /^clip-[a-z0-9-]+\.mp4$/.test(clip) ? "avance-" + clip : clip;
}

export const familiasDePortada = [
  { productId: "banana-split", alternate: "paletas", image: "escena-menu-helados.webp" },
  { productId: "ensalada", alternate: "fresas", image: "escena-menu-fruteria.webp" },
  { productId: "mocaccino", alternate: "desayuno", image: "escena-menu-cafeteria.webp" },
];

// El Drive define los recortes de portada. El nombre y el destino de cada
// enlace proceden de la categoría actual de un producto visible.
export function familiasActivas(products) {
  const familias = new Map();
  for (const { productId, alternate, image } of familiasDePortada) {
    const p = products.find((p) => p.id === productId) || products.find((p) => p.id === alternate);
    if (!p || familias.has(p.category)) continue;
    familias.set(p.category, {
      productId: p.id,
      category: p.category,
      image: p.id === productId ? image : p.image,
    });
  }
  return [...familias.values()];
}
