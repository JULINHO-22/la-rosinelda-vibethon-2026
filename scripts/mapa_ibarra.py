"""Convierte un extracto OSM de Ibarra a un recurso vectorial local. Python 3.10+.

Uso desde la raíz: python scripts/mapa_ibarra.py ruta/al/extracto.osm
Origen: https://api.openstreetmap.org/api/0.6/map?bbox=-78.136,0.329,-78.106,0.357
Se omiten datos de editores, direcciones de viviendas y comercios. No hay descarga
durante la compilación ni al visitar la web.
"""
import json
import math
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

# Coordenadas de la ficha municipal (data-lat, data-lng).
lat, lon = 0.342902, -78.120908
fuente = "https://visitibarra.ec/servicios_detalle.php?id=148"


def punto(n):
    # Plano tangente WGS84 en metros, positivo al este y al sur.
    return (round((float(n.get("lon")) - lon) * 111317.5, 1),
            round((lat - float(n.get("lat"))) * 110574.3, 1))


def zona(t):
    if t.get("natural") == "water" or t.get("waterway") == "riverbank":
        return "agua"
    if t.get("building") and t["building"] != "no":
        return "edificios"
    if t.get("leisure") in ("park", "garden", "pitch", "playground", "stadium") or t.get("landuse") in (
        "forest", "grass", "recreation_ground", "meadow", "flowerbed", "cemetery"
    ) or t.get("natural") in ("wood", "grassland"):
        return "parques"
    if t.get("amenity") in ("school", "university", "hospital", "marketplace", "bus_station"):
        return "recintos"


def referencia(t):
    if t.get("leisure") in ("park", "stadium"):
        return "parque"
    return {"marketplace": "mercado", "bus_station": "terminal", "hospital": "hospital",
            "university": "escuela", "school": "escuela"}.get(t.get("amenity"))


def aplanar(puntos):
    return [int(c) if c.is_integer() else c for p in puntos for c in p]


def convertir(origen):
    raiz = ET.parse(origen).getroot()
    nodos = {n.get("id"): punto(n) for n in raiz.iter("node")}
    capas, vias, sitios = {}, [], []
    for via in raiz.iter("way"):
        t = {n.get("k"): n.get("v") for n in via.findall("tag")}
        puntos = [nodos[n.get("ref")] for n in via.iter("nd")]
        if len(puntos) < 2:
            continue
        nombre = " ".join(t.get("name", "").split())
        for original, correccion in (
            ("Teodoro Gomez", "Teodoro Gómez"), ("German Grijalva", "Germán Grijalva"),
            ("Treminal", "Terminal"), ("Niñes", "Niñez"), ("Sancez", "Sánchez"),
            ("Infaltil", "Infantil"), ("del Triangulo", "del Triángulo"),
        ):
            nombre = nombre.replace(original, correccion)
        tipo = t.get("highway", "").split("_")[0]
        capa = None
        if tipo and tipo not in ("construction", "proposed", "services"):
            nivel = {"primary": 4, "trunk": 4, "secondary": 3, "tertiary": 2,
                     "residential": 1, "unclassified": 1}.get(tipo, 0)
            vias.append([nivel, nombre if nivel else "", aplanar(puntos)])
        elif t.get("railway") == "rail":
            capa = "tren"
        elif t.get("waterway") in ("river", "stream", "canal"):
            capa = "rios"
        elif puntos[0] == puntos[-1] and len(puntos) > 3:
            capa = zona(t)
            categoria = referencia(t)
            if categoria and nombre:
                x, y = zip(*puntos[:-1])
                centro = (round((min(x)+max(x))/2), round((min(y)+max(y))/2))
                if max(map(abs, centro)) < 1480:
                    sitios.append([categoria, nombre, *centro])
        if capa:
            capas.setdefault(capa, []).append(aplanar(puntos))
    assert len(vias) > 1000 and any("Bartolomé García" == v[1] for v in vias)
    sitios.sort(key=lambda s: math.hypot(s[2], s[3]))
    mapa = {
        "licencia": "© OpenStreetMap contributors, ODbL 1.0 · https://www.openstreetmap.org/copyright",
        "fuente": fuente, "centro": [lat, lon], "radioMetros": 1480,
        "direccion": "Bartolomé García 345 y Av. Teodoro Gómez", "localidad": "Ibarra",
        "capas": capas, "vias": vias, "sitios": sitios
    }
    destino = Path("catalogo/assets/ibarra.json")
    destino.write_text(json.dumps(mapa, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(vias)} vías, {len(sitios)} referencias, {destino.stat().st_size} bytes")


if __name__ == "__main__":
    convertir(sys.argv[1])
