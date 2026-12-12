// El catálogo y la compilación solo pueden enviar enlaces públicos, nunca URL firmadas.
export function esMedioPublico(valor) {
  if (!URL.canParse(valor)) return false;
  const url = new URL(valor);
  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(".public.blob.vercel-storage.com") &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    !url.port
  );
}
