// 把 OpenStreetMap 原始資料（data/raw/osm-campus.json）與高程（data/raw/elevation.json）
// 整理成網頁要用的精簡資料 src/data/campus.json。
//
// 座標：以 (lat0, lon0) 為原點的區域平面，單位公尺；x 往東、z 往南（等於 Three.js 的 +x / +z，北方是 -z）。
// 重新抓資料：scripts/fetch-data.mjs；整理：npm run data
//
// 資料來源：© OpenStreetMap contributors（ODbL 1.0）；高程 Copernicus DEM GLO-90（經 Open-Meteo Elevation API）。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/raw/osm-campus.json'), 'utf8'));
const ELEV = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/raw/elevation.json'), 'utf8'));

const LAT0 = 23.9508;
const LON0 = 120.9294;
const R = 6371000;
const K = Math.PI / 180;
const CAMPUS_WAY = 207630685;

const toXZ = (p) => [
  round1((p.lon - LON0) * K * R * Math.cos(LAT0 * K)),
  round1(-(p.lat - LAT0) * K * R),
];
function round1(v) { return Math.round(v * 10) / 10; }

// ---------- 幾何小工具 ----------
function signedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}
function dropClosing(pts) {
  if (pts.length > 1) {
    const a = pts[0], b = pts[pts.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) return pts.slice(0, -1);
  }
  return pts;
}
function isClosed(geom) {
  if (!geom || geom.length < 4) return false;
  const a = geom[0], b = geom[geom.length - 1];
  return a.lat === b.lat && a.lon === b.lon;
}
function distToSeg(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = dx * dx + dz * dz;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx, z = a[1] + t * dz;
  return Math.hypot(p[0] - x, p[1] - z);
}
// Douglas–Peucker：減少邊數（建築的小凹凸會讓屋頂內縮出錯）
function simplify(pts, tol, closed) {
  if (pts.length <= (closed ? 4 : 2)) return pts;
  const work = closed ? [...pts, pts[0]] : pts;
  const keep = new Uint8Array(work.length);
  keep[0] = keep[work.length - 1] = 1;
  const stack = [[0, work.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let best = -1, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = distToSeg(work[i], work[s], work[e]);
      if (d > best) { best = d; idx = i; }
    }
    if (best > tol) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
  }
  let out = work.filter((_, i) => keep[i]);
  if (closed) out = out.slice(0, -1);
  return out.length >= (closed ? 3 : 2) ? out : pts;
}
function normPoly(geom, tol = 1.0) {
  let p = dropClosing(geom.map(toXZ));
  p = simplify(p, tol, true);
  if (signedArea(p) < 0) p.reverse(); // 一律同一個方向（面積為正）
  return p;
}
function centroid(poly) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const f = x1 * z2 - x2 * z1;
    a += f; cx += (x1 + x2) * f; cz += (z1 + z2) * f;
  }
  a /= 2;
  return a ? [round1(cx / (6 * a)), round1(cz / (6 * a))] : poly[0];
}
function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ---------- 校園範圍 ----------
const campusEl = RAW.elements.find((e) => e.id === CAMPUS_WAY);
if (!campusEl) throw new Error('找不到校園範圍 way ' + CAMPUS_WAY);
const boundary = normPoly(campusEl.geometry, 0.5);

// ---------- 建築 ----------
// 樓層：OSM 有 building:levels 就照用；沒有的用下面的估計值（est: true，畫面說明會寫）。
const LEVEL_GUESS = {
  圖書資訊大樓: 5, 綜合教學大樓: 5, 教育學院: 5, 科技一館: 4, 體育健康中心: 4,
  暨大行旅: 4, 學人會館: 3, 男生宿舍: 5, 學生餐廳: 2, 米娅私廚: 2,
  總配電站: 1, 警衛室: 1, 四果坑警衛室: 1, 台電受電室: 1, 廁所: 1, 咖啡塾: 1,
  校長宿舍: 2, 副校長宿舍A: 2, 副校長宿舍B: 2, '研究生宿舍水塔、熱水器': 3,
};
// 外牆（照 Google 衛星空拍與暨大官網、新聞的校園照片，2026/12 查）：
//   行政大樓、人文／管理／教育學院、綜合教學大樓、科技一～四館、學生活動中心、女生宿舍＝紅磚牆＋淺灰石材
//   圖書資訊大樓＝灰白石材（大柱廊）；體育健康中心＝紅磚牆＋淺灰金屬屋頂；男生宿舍＝鮭粉色外牆
//   研究生宿舍＝米白牆＋紅色腰帶；學人會館、暨大行旅、學人宿舍小屋＝米白牆＋藍灰屋頂
const BRICK = new Set(['行政大樓', '人文學院', '管理學院', '教育學院', '綜合教學大樓', '科技一館', '科技二館', '科技三館', '科技四館', '學生活動中心', '女生宿舍', '地震館', '學生餐廳']);
function styleOf(name, tags, area) {
  if (BRICK.has(name)) return 'brick';
  if (name === '圖書資訊大樓') return 'stone';
  if (name === '體育健康中心') return 'gym';
  if (name === '男生宿舍') return 'salmon';
  if (/研究生宿舍$/.test(name)) return 'band';
  if (name === '咖啡塾') return 'wood';
  if (/校長宿舍/.test(name)) return 'cream';
  if (area < 420) return 'utility';
  return 'cream';
}
// 屋頂：積木疊成的階梯屋頂（hip）；小型設施平頂；小屋、廟、咖啡館兩坡（gable，同樣用積木疊）
function roofOf(style, levels, area) {
  if (style === 'utility') return 'flat';
  if (style === 'wood' || style === 'temple') return 'gable';
  if (style === 'cream' && area < 420) return 'gable';
  if (area < 250) return 'flat';
  return 'hip';
}

const buildings = [];
function addBuilding(e, polyGeom) {
  const t = e.tags || {};
  const name = t.name || '';
  const poly = normPoly(polyGeom, 1.2);
  if (poly.length < 3) return;
  const area = Math.abs(signedArea(poly));
  const osmLevels = parseInt(t['building:levels'], 10);
  let levels = Number.isFinite(osmLevels) ? osmLevels : (LEVEL_GUESS[name] ?? (area < 400 ? 1 : 2));
  const style = styleOf(name, t, area);
  buildings.push({
    id: e.id,
    name,
    levels,
    est: !Number.isFinite(osmLevels),
    style,
    roof: roofOf(style, levels, area),
    tower: name === '行政大樓' ? 1 : 0,
    poly,
  });
}

// ---------- 區域、道路 ----------
const areas = [];
const roads = [];
const treeRows = [];
const pois = [];

const ROAD_W = { residential: 9, unclassified: 8, service: 5.5, pedestrian: 5, footway: 2.5, steps: 3, track: 3, path: 2 };
const ROAD_KIND = { residential: 'main', unclassified: 'main', service: 'service', pedestrian: 'plaza', footway: 'foot', steps: 'foot', track: 'foot', path: 'foot' };

for (const e of RAW.elements) {
  const t = e.tags || {};
  if (e.id === CAMPUS_WAY) continue;

  if (e.type === 'node') {
    if (t.tourism === 'artwork' || t.amenity === 'fountain') {
      const [x, z] = toXZ(e);
      pois.push({ kind: t.amenity === 'fountain' ? 'fountain' : 'artwork', name: t.name || '', x, z });
    }
    continue;
  }

  // 建築（way 或 multipolygon 的外圈）
  if (t.building) {
    if (e.type === 'way') addBuilding(e, e.geometry);
    else if (e.type === 'relation') {
      for (const m of e.members || []) if (m.role === 'outer' && m.geometry && isClosed(m.geometry)) addBuilding(e, m.geometry);
    }
    if (t.amenity === 'fountain') { /* 不會發生 */ }
    continue;
  }
  if (t.amenity === 'place_of_worship' && e.type === 'way') {
    // 福安宮：本地小廟，紅牆橘瓦
    const poly = normPoly(e.geometry, 0.8);
    buildings.push({ id: e.id, name: t.name || '廟', levels: 1, est: true, style: 'temple', roof: 'gable', tower: 0, poly });
    continue;
  }

  if (e.type === 'relation' && t.leisure === 'track') {
    for (const m of e.members || []) {
      if (!m.geometry || !isClosed(m.geometry)) continue;
      areas.push({ kind: m.role === 'inner' ? 'field' : 'track', name: t.name || '', poly: normPoly(m.geometry, 0.5) });
    }
    continue;
  }
  if (e.type !== 'way' || !e.geometry) continue;

  const closed = isClosed(e.geometry);
  if (t.highway) {
    const hw = t.highway;
    const kind = ROAD_KIND[hw];
    if (!kind) continue;
    if (closed && (t.area === 'yes' || hw === 'pedestrian')) {
      areas.push({ kind: 'plaza', name: t.name || '', poly: normPoly(e.geometry, 0.8) });
    } else {
      roads.push({ kind, name: t.name || '', w: ROAD_W[hw], pts: simplify(e.geometry.map(toXZ), 0.8, false) });
    }
    continue;
  }
  if (t.natural === 'tree_row') {
    treeRows.push({ species: /櫻/.test(t.name || '') ? 'cherry' : 'broadleaf', name: t.name || '', pts: e.geometry.map(toXZ) });
    continue;
  }
  if (!closed) continue;

  let kind = null;
  if (t.natural === 'water' || t.water) kind = 'water';
  else if (t.landuse === 'grass' || t.natural === 'grassland') kind = 'lawn';
  else if (t.leisure === 'park' || t.leisure === 'garden' || t.tourism === 'picnic_site') kind = 'park';
  else if (t.landuse === 'forest') kind = 'forest';
  else if (t.leisure === 'pitch') kind = /tennis|basketball|volleyball/.test(t.sport || '') ? 'court' : 'field';
  else if (t.amenity === 'parking') kind = 'parking';
  else if (t.amenity === 'motorcycle_parking' || t.amenity === 'bicycle_parking' || t.man_made === 'wastewater_plant' || t.amenity === 'recycling') kind = 'paved';
  else if (t.landuse === 'residential') kind = 'residential';
  else if (t.amenity === 'fountain') {
    const c = centroid(normPoly(e.geometry, 0.3));
    pois.push({ kind: 'fountain', name: t.name || '噴水池', x: c[0], z: c[1] });
    continue;
  }
  if (!kind) continue;
  const poly = normPoly(e.geometry, kind === 'water' ? 2 : 0.8);
  if (poly.length < 3) continue;
  areas.push({ kind, name: t.name || '', sport: t.sport || '', poly });
}

// 河流多邊形（桃米溪）遠超出校園：只留跟校園外框範圍有交集的部分，用外框的 bbox 裁點。
{
  const minX = Math.min(...boundary.map((p) => p[0])) - 60, maxX = Math.max(...boundary.map((p) => p[0])) + 60;
  const minZ = Math.min(...boundary.map((p) => p[1])) - 60, maxZ = Math.max(...boundary.map((p) => p[1])) + 60;
  for (const a of areas) {
    if (a.kind !== 'water') continue;
    const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]);
    if (Math.max(...xs) - Math.min(...xs) < 800) continue;
    a.poly = a.poly.map(([x, z]) => [Math.max(minX, Math.min(maxX, x)), Math.max(minZ, Math.min(maxZ, z))]);
    a.big = true;
  }
}

// 學人宿舍（landuse=residential）：OSM 沒畫個別房子，衛星照片上是一排排獨棟小屋 → 用格點放小屋（generated）。
let gen = 0;
for (const a of areas) {
  if (a.kind !== 'residential' || !a.name) continue;
  const xs = a.poly.map((p) => p[0]), zs = a.poly.map((p) => p[1]);
  for (let x = Math.min(...xs) + 10; x < Math.max(...xs) - 6; x += 19) {
    for (let z = Math.min(...zs) + 10; z < Math.max(...zs) - 6; z += 17) {
      const ok = [[-5, -4], [5, -4], [5, 4], [-5, 4]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, a.poly));
      const nearRoad = roads.some((r) => r.kind !== 'foot' && r.pts.some((p, i) => i > 0 && distToSeg([x, z], r.pts[i - 1], p) < r.w / 2 + 6));
      if (!ok || nearRoad) continue;
      const w = 5, d = 4;
      buildings.push({
        id: `house-${++gen}`, name: '', levels: 2, est: true, style: 'cream', roof: 'gable', tower: 0, generated: true,
        poly: [[x - w, z - d], [x + w, z - d], [x + w, z + d], [x - w, z + d]].map((p) => p.map(round1)),
      });
    }
  }
}

// ---------- 地標標籤 ----------
const byName = (n) => buildings.find((b) => b.name === n);
const areaByName = (n) => areas.find((a) => a.name === n);
const label = (text, obj, dy = 0) => obj ? { text, at: centroid(obj.poly), dy } : null;
// ---------- 機車入口：南側桃米路 → 暨大入口機車道（髮夾彎爬坡）→ 四果坑警衛室 → 機車道 ----------
// 校地邊界（OSM）南側只到 z≈520 公尺，機車道下半段在邊界外會被整段切掉；
// 這裡把「機車道下半段＋桃米路接口」做成島的一條坡道半島（peninsulas），路照真實路線畫上去。
const peninsulas = [];
const motoLabels = [];
{
  const moto = roads.filter((r) => /機車道/.test(r.name) && !/禁行機車/.test(r.name));
  for (const r of moto) r.moto = true;
  // 桃米路：只取接口前後 85 公尺
  const ENT_PATH = path.join(ROOT, 'data/raw/osm-entrance.json');
  const lower = roads.find((r) => r.name === '暨大入口機車道' && r.pts.some((q) => !pointInPoly(q[0], q[1], boundary)));
  if (lower && fs.existsSync(ENT_PATH)) {
    const ent = JSON.parse(fs.readFileSync(ENT_PATH, 'utf8'));
    const end = lower.pts.reduce((a, q) => (q[1] > a[1] ? q : a)); // 最南端＝接桃米路
    // 走廊：機車道在邊界外的部分（含往內一點）
    const firstOut = lower.pts.findIndex((q) => !pointInPoly(q[0], q[1], boundary));
    const corridor = lower.pts.slice(Math.max(0, firstOut - 1));
    peninsulas.push({ name: '暨大入口機車道', r: 20, pts: corridor });
    for (const w of ent.elements) {
      const pts = simplify(w.geometry.map(toXZ), 0.8, false).filter((q) => Math.hypot(q[0] - end[0], q[1] - end[1]) < 85);
      if (pts.length < 2) continue;
      roads.push({ kind: 'main', name: w.tags.name || '桃米路', w: 8, pts, ext: true });
      peninsulas.push({ name: w.tags.name || '桃米路', r: 15, pts });
    }
    motoLabels.push({ text: '機車入口（桃米路）', at: [round1(end[0]), round1(end[1])], dy: 0 });
  }
  const long = moto.filter((r) => r.name === '機車道').sort((a, b) => b.pts.length - a.pts.length)[0];
  if (long) motoLabels.push({ text: '機車道', at: long.pts[Math.floor(long.pts.length * 0.55)].map(round1), dy: 0 });
}

const sci = ['科技一館', '科技二館', '科技三館', '科技四館'].map(byName).filter(Boolean);
const sciAt = sci.length ? [round1(sci.reduce((s, b) => s + centroid(b.poly)[0], 0) / sci.length), round1(sci.reduce((s, b) => s + centroid(b.poly)[1], 0) / sci.length)] : null;
const dorms = ['女生宿舍', '男生宿舍'].map(byName).filter(Boolean);
const dormAt = dorms.length ? [round1(dorms.reduce((s, b) => s + centroid(b.poly)[0], 0) / dorms.length), round1(dorms.reduce((s, b) => s + centroid(b.poly)[1], 0) / dorms.length)] : null;
const gate = byName('警衛室');
const labels = [
  label('行政大樓', byName('行政大樓'), 1),
  label('圖書資訊大樓', byName('圖書資訊大樓')),
  label('大草原', areaByName('大草原')),
  label('人文學院', byName('人文學院')),
  label('管理學院', byName('管理學院')),
  label('教育學院', byName('教育學院')),
  sciAt && { text: '科技學院', at: sciAt, dy: 0 },
  label('體育健康中心', byName('體育健康中心')),
  label('田徑場', areas.find((a) => a.kind === 'track')),
  dormAt && { text: '學生宿舍', at: dormAt, dy: 0 },
  label('櫻花步道', areaByName('櫻花步道大草皮')),
  label('月池', areaByName('月池')),
  gate && { text: '校門', at: centroid(gate.poly), dy: 0 },
  ...motoLabels,
].filter(Boolean);

// ---------- 輸出 ----------
const out = {
  meta: {
    name: '國立暨南國際大學',
    origin: [LAT0, LON0],
    units: 'meters, x=east, z=south',
    sources: [
      'Map data © OpenStreetMap contributors (ODbL 1.0), fetched ' + RAW.osm3s.timestamp_osm_base,
      'Elevation: Copernicus DEM GLO-90 via Open-Meteo Elevation API',
    ],
  },
  boundary,
  peninsulas,
  elevation: { n: ELEV.N, x0: ELEV.x0, x1: ELEV.x1, z0: ELEV.z0, z1: ELEV.z1, values: ELEV.elev.map((v) => Math.round(v)) },
  buildings,
  areas,
  roads,
  treeRows,
  pois,
  labels,
};
fs.writeFileSync(path.join(ROOT, 'src/data/campus.json'), JSON.stringify(out));
const counts = areas.reduce((m, a) => ((m[a.kind] = (m[a.kind] || 0) + 1), m), {});
console.log(`buildings ${buildings.length}（生成小屋 ${gen}）, roads ${roads.length}, areas`, counts, `treeRows ${treeRows.length}, pois ${pois.length}, labels ${labels.length}`);
console.log('size', fs.statSync(path.join(ROOT, 'src/data/campus.json')).size, 'bytes');
