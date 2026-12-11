import { cp, mkdir, readdir } from "node:fs/promises";
await mkdir("dist", { recursive: true });
for (const name of await readdir("catalogo")) {
  if (name === "assets" || /\.(css|js|html)$/.test(name))
    await cp("catalogo/" + name, "dist/" + name, { recursive: true });
}
