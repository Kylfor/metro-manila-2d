import fs from 'node:fs';

const LAT_MIN = 14.6197;
const LAT_MAX = 14.6257;
const LON_MIN = 120.9795;
const LON_MAX = 120.9870;
const BBOX = `${LAT_MIN},${LON_MIN},${LAT_MAX},${LON_MAX}`;

const query = `
[out:json][timeout:25];
(
  way["highway"](${BBOX});
  way["railway"](${BBOX});
  way["building"](${BBOX});
  node["railway"="station"](${BBOX});
  node["amenity"](${BBOX});
  node["shop"](${BBOX});
);
out body;
>;
out skel qt;
`;

console.log('Fetching Overpass API data for Blumentritt x Rizal Ave...');
const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json',
    'User-Agent': 'MetroManila2DExplorer/1.0'
  },
  body: 'data=' + encodeURIComponent(query)
});
if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
const raw = await res.json();

const nodes = new Map();
for (const el of raw.elements) {
  if (el.type === 'node') nodes.set(el.id, el);
}

const WORLD_W = 2400;
const WORLD_H = 2100;
const proj = (lat, lon) => [
  Math.round(((lon - LON_MIN) / (LON_MAX - LON_MIN)) * WORLD_W),
  Math.round((1 - (lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * WORLD_H)
];

const roads = [];
const rails = [];
const buildings = [];
const pois = [];

for (const el of raw.elements) {
  if (el.type === 'way' && el.nodes?.length > 1) {
    const pts = el.nodes.map((id) => nodes.get(id)).filter(Boolean).map((n) => proj(n.lat, n.lon));
    if (pts.length < 2) continue;
    const tags = el.tags || {};
    if (tags.highway) {
      roads.push({ name: tags.name || '', kind: tags.highway, pts });
    } else if (tags.railway) {
      rails.push({ name: tags.name || '', kind: tags.railway, pts });
    } else if (tags.building) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      buildings.push({ name: tags.name || '', pts, bbox: [minX, minY, maxX, maxY] });
    }
  } else if (el.type === 'node' && el.tags?.name) {
    const [x, y] = proj(el.lat, el.lon);
    pois.push({ name: el.tags.name, kind: el.tags.railway || el.tags.amenity || el.tags.shop, x, y });
  }
}

const [spawnX, spawnY] = proj(14.6226, 120.9826); // Corner of Blumentritt Rd & Rizal Ave

fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync(
  'public/data/blumentritt-osm.json',
  JSON.stringify({
    world: { width: WORLD_W, height: WORLD_H },
    spawn: { x: spawnX, y: spawnY },
    roads,
    rails,
    buildings,
    pois
  })
);
console.log('Saved OSM:', { spawn: [spawnX, spawnY], roads: roads.length, rails: rails.length, buildings: buildings.length, pois: pois.length });
