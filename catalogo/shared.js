export const $ = (s, r = document) => r.querySelector(s);
export const all = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
export const money = (cents) => "$" + (cents / 100).toFixed(2).replace(".", ",");
export const norm = (s) =>
  s
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export async function api(op, body, signal) {
  let res, data;
  try {
    res = await fetch(
      "/api/tienda?op=" + op,
      body
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal }
        : { cache: "no-store", signal },
    );
    data = await res.json();
  } catch {
    throw new Error("No se recibió respuesta de la tienda. Revisa la conexión y vuelve a intentarlo.");
  }
  if (!res.ok)
    throw Object.assign(new Error(data.error || "No se pudo cargar la información."), {
      status: res.status,
    });
  return data;
}
export const asset = (files, name) => files[name] || "/assets/" + name;
