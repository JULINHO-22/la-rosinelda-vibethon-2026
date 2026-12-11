export const copasConEscena = ["copa-rosinelda", "copa-tropical", "copa-amor"];
export function nombreVistaPrevia(clip) {
  return /^clip-[a-z0-9-]+\.mp4$/.test(clip) ? "avance-" + clip : clip;
}

export const familiasDePortada = [
  { category: "Helados", productId: "banana-split", image: "escena-menu-helados.webp" },
  { category: "Frutería", productId: "ensalada", image: "escena-menu-fruteria.webp" },
  { category: "Cafetería", productId: "mocaccino", image: "escena-menu-cafeteria.webp" },
];
