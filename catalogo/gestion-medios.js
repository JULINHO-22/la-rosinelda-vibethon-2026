import { $, api, asset } from "./shared.js";

const MB = 1024 * 1024;

export function mediaEditor(data, product, photos, option) {
  const clips = new Map();
  for (const p of data.products) if (p.clip) clips.set(p.clip, p.title);
  for (const name of [...Object.keys(data.media), ...data.uploads]) {
    if (/^clip-[a-z0-9-]+\.mp4$/.test(name) && !clips.has(name))
      clips.set(name, name.slice(5, -4).replaceAll("-", " "));
    if (/^subida-.*\.mp4$/.test(name)) clips.set(name, "Video subido · " + name.slice(7, 13));
  }
  const options = (map, selected) => [...map].map(([file, title]) => option(file, title, selected)).join("");
  return `<fieldset class="product-media">
    <legend>Foto y video</legend>
    <div class="media-line">
      <img alt="Foto del producto" hidden>
      <div>
        <label>Foto principal<select name="image" required>
          <option value="">Elige una foto</option>${options(photos, product.image)}
        </select></label>
        <label class="choose">Subir foto<input type="file" id="photo-file" accept="image/jpeg,image/webp,image/png"></label>
        <small>JPG, PNG o WebP · hasta 15 MB</small>
      </div>
    </div>
    <div class="media-line">
      <video controls muted playsinline preload="metadata" hidden></video>
      <div>
        <label>Video opcional<select name="clip">
          <option value="">Sin video</option>${options(clips, product.clip)}
        </select></label>
        <label class="choose">Subir video<input type="file" id="clip-file" accept="video/mp4"></label>
        <small>MP4 (H.264) · hasta 3 MB</small>
      </div>
    </div>
    <small>Al guardar, los archivos se alojan en una galería pública. Usa solo material del negocio. Beta · ${data.uploads.length} de 24 archivos.</small>
    <strong role="alert"></strong>
  </fieldset>`;
}

export function bindMedia(root, sheet, files) {
  const alert = $(".product-media strong", root);
  for (const [id, name, tag] of [["photo-file", "image", "img"], ["clip-file", "clip", "video"]]) {
    const input = $("#" + id, root);
    const select = $("select[name=" + name + "]", root);
    const preview = $(".product-media " + tag, root);
    const photo = tag === "img";
    let url;
    const release = () => {
      if (url) URL.revokeObjectURL(url);
      url = null;
      if (!photo) preview.pause();
    };
    sheet.addEventListener("close", release, { once: true });
    const show = () => {
      release();
      const chosen = select.value === "local";
      if (chosen) url = URL.createObjectURL(input.files[0]);
      preview.hidden = !select.value;
      if (preview.hidden) preview.removeAttribute("src");
      else preview.src = url || asset(files, select.value);
    };
    select.onchange = () => {
      input.setCustomValidity("");
      alert.textContent = "";
      show();
    };
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      const limit = photo ? 15 : 3;
      select.querySelector('[value="local"]')?.remove();
      alert.textContent = "";
      if (file.size > limit * MB || !file.size) {
        alert.textContent = "Selecciona un archivo de hasta " + limit + " MB.";
      } else if (photo ? !/^image\/(jpeg|png|webp)$/.test(file.type) : file.type !== "video/mp4") {
        alert.textContent = photo ? "Elige una foto JPG, PNG o WebP." : "Elige un video MP4.";
      } else {
        select.add(new Option(file.name, "local", false, true));
      }
      input.setCustomValidity(alert.textContent);
      if (alert.textContent) input.value = "";
      show();
    };
    show();
  }
}

async function optimize(file) {
  const image = await createImageBitmap(file).catch(() => { throw Error("No se pudo leer la foto."); });
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
  if (!blob || blob.type !== "image/webp" || blob.size > 3 * MB)
    throw Error("No se pudo optimizar la foto. Prueba con una imagen más pequeña en Chrome.");
  return blob;
}

async function upload(file) {
  const bytes = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("No se pudo leer el archivo."));
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(file);
  });
  return (await api("upload", { bytes })).filename;
}

export async function uploadMedia(root, { image, clip }) {
  const section = $(".product-media", root);
  const submit = $("button[type=submit]", root);
  const label = submit.textContent;
  section.disabled = true;
  try {
    if (image === "local") {
      submit.textContent = "Subiendo foto…";
      image = await upload(await optimize($("#photo-file", root).files[0]));
    }
    if (clip === "local") {
      submit.textContent = "Subiendo video…";
      clip = await upload($("#clip-file", root).files[0]);
    }
    return { image, clip: clip || null };
  } finally {
    section.disabled = false;
    submit.textContent = label;
  }
}
