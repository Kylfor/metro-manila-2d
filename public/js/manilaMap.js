/**
 * Geographically projected Metro Manila 2D Tilemap (120 x 96).
 * Real WGS84 lat/lon coordinates are projected onto a walkable game grid.
 */

export const MAP_W = 120;
export const MAP_H = 96;

export const TILE_TYPE = {
  CITY: 0,
  ROAD: 1,
  WATER: 2,
  PARK: 3,
  BRIDGE: 4,
  RAIL: 5,
  STATION: 6
};

const LAT_MIN = 14.530;
const LAT_MAX = 14.660;
const LON_MIN = 120.966;
const LON_MAX = 121.080;

export function project(lat, lon) {
  const x = Math.round(((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (MAP_W - 8)) + 4;
  const y = Math.round((1 - (lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * (MAP_H - 8)) + 4;
  return {
    x: Math.max(2, Math.min(MAP_W - 3, x)),
    y: Math.max(2, Math.min(MAP_H - 3, y))
  };
}

export const ROADS = [
  {
    id: 'edsa',
    name: 'EDSA (Epifanio de los Santos Ave / C-4)',
    fact: 'Opened in 1940 as Highway 54 and spanning 23.8 km, EDSA is Metro Manila’s primary circumferential artery linking Caloocan, Quezon City, San Juan, Mandaluyong, Makati, and Pasay.',
    points: [
      [14.6543, 120.9839], [14.6574, 121.0039], [14.6521, 121.0323],
      [14.6426, 121.0387], [14.6195, 121.0511], [14.5878, 121.0567],
      [14.5812, 121.0537], [14.5673, 121.0456], [14.5491, 121.0279],
      [14.5378, 121.0022], [14.5351, 120.9822]
    ]
  },
  {
    id: 'roxas_blvd',
    name: 'Roxas Boulevard',
    fact: 'Tracing the curve of Manila Bay, Roxas Boulevard (formerly Dewey Boulevard) connects Intramuros and Luneta to Cultural Center of the Philippines and Pasay.',
    points: [
      [14.5896, 120.9746], [14.5826, 120.9787], [14.5612, 120.9876], [14.5351, 120.9920]
    ]
  },
  {
    id: 'taft_ave',
    name: 'Taft Avenue',
    fact: 'Named after US Governor-General William Howard Taft, this historic north-south corridor runs beneath LRT-1 past Manila City Hall, PGH, and De La Salle University.',
    points: [
      [14.5945, 120.9808], [14.5825, 120.9846], [14.5766, 120.9881],
      [14.5633, 120.9948], [14.5477, 120.9986], [14.5376, 121.0006]
    ]
  },
  {
    id: 'rizal_ave',
    name: 'Rizal Avenue (Avenida)',
    fact: 'One of Manila’s oldest commercial spines, stretching north from Carriedo and Quiapo through Blumentritt all the way to Monumento.',
    points: [
      [14.5992, 120.9813], [14.6054, 120.9821], [14.6227, 120.9829], [14.6543, 120.9839]
    ]
  },
  {
    id: 'espana_quezon',
    name: 'España Blvd & Quezon Avenue',
    fact: 'Radial Road 7 runs northeast from Quiapo past the University of Santo Tomas (UST) and Welcome Rotonda into Quezon Memorial Circle.',
    points: [
      [14.5988, 120.9838], [14.6095, 120.9896], [14.6184, 121.0019],
      [14.6426, 121.0387], [14.6514, 121.0493]
    ]
  },
  {
    id: 'aurora_recto',
    name: 'Recto Ave & Aurora Boulevard',
    fact: 'Radial Road 6 connects Manila’s University Belt and Divisoria eastward through Araneta Center–Cubao to Katipunan.',
    points: [
      [14.6020, 120.9705], [14.6036, 120.9835], [14.6009, 120.9926],
      [14.6050, 121.0150], [14.6228, 121.0528], [14.6309, 121.0726]
    ]
  },
  {
    id: 'ayala_bgc',
    name: 'Ayala Avenue & McKinley / BGC',
    fact: 'Once the runway of Nielson Field (Manila’s 1937 airport), Ayala Avenue is now Makati’s financial heart, linking east toward Bonifacio Global City.',
    points: [
      [14.5570, 121.0190], [14.5547, 121.0244], [14.5491, 121.0279],
      [14.5508, 121.0504], [14.5520, 121.0640]
    ]
  },
  {
    id: 'katipunan',
    name: 'Katipunan Avenue (C-5 North)',
    fact: 'Running along Quezon City’s eastern ridge, Katipunan Avenue links UP Diliman, Ateneo, and Miriam College.',
    points: [
      [14.6549, 121.0685], [14.6390, 121.0720], [14.6309, 121.0726], [14.6150, 121.0715]
    ]
  }
];

export const STATIONS = [
  // LRT-1 (Green)
  { id: 'lrt1_monumento', name: 'Monumento Station', line: 'LRT-1', color: '#22c55e', lat: 14.6543, lon: 120.9839, city: 'Caloocan', fact: 'Northern hub of LRT-1 beside the Bonifacio Monument.' },
  { id: 'lrt1_blumentritt', name: 'Blumentritt Station', line: 'LRT-1', color: '#22c55e', lat: 14.6227, lon: 120.9829, city: 'Manila', fact: 'Interchanges with PNR Blumentritt and serves Santa Cruz & Sampaloc.' },
  { id: 'lrt1_djose', name: 'Doroteo Jose Station', line: 'LRT-1', color: '#22c55e', lat: 14.6054, lon: 120.9821, city: 'Manila', transfer: 'lrt2_recto', fact: 'Opened in 1984; connects via elevated walkway to LRT-2 Recto.' },
  { id: 'lrt1_central', name: 'Central Terminal', line: 'LRT-1', color: '#22c55e', lat: 14.5928, lon: 120.9816, city: 'Manila', fact: 'Serves Intramuros, Manila City Hall, and Arroceros Forest Park.' },
  { id: 'lrt1_un', name: 'United Nations Station', line: 'LRT-1', color: '#22c55e', lat: 14.5825, lon: 120.9846, city: 'Manila', fact: 'Gateway to Rizal Park (Luneta), National Museum, and NBI.' },
  { id: 'lrt1_vitocruz', name: 'Vito Cruz Station', line: 'LRT-1', color: '#22c55e', lat: 14.5633, lon: 120.9948, city: 'Manila', fact: 'Serves De La Salle University, College of Saint Benilde, and Rizal Memorial.' },
  { id: 'lrt1_edsa', name: 'EDSA Station (LRT-1)', line: 'LRT-1', color: '#22c55e', lat: 14.5388, lon: 121.0006, city: 'Pasay', transfer: 'mrt3_taft', fact: 'Major southern transfer linking LRT-1 directly to MRT-3 Taft Avenue.' },

  // LRT-2 (Purple)
  { id: 'lrt2_recto', name: 'Recto Station', line: 'LRT-2', color: '#a855f7', lat: 14.6036, lon: 120.9835, city: 'Manila', transfer: 'lrt1_djose', fact: 'Western terminus of LRT-2 in Manila’s University Belt.' },
  { id: 'lrt2_legarda', name: 'Legarda Station', line: 'LRT-2', color: '#a855f7', lat: 14.6009, lon: 120.9926, city: 'Manila', fact: 'Serves San Beda, CEU, and Malacañang’s Sampaloc side.' },
  { id: 'lrt2_vmapa', name: 'V. Mapa Station', line: 'LRT-2', color: '#a855f7', lat: 14.6041, lon: 121.0171, city: 'Manila', fact: 'Located in Santa Mesa near PUP and SM Sta. Mesa.' },
  { id: 'lrt2_cubao', name: 'Cubao Station (LRT-2)', line: 'LRT-2', color: '#a855f7', lat: 14.6228, lon: 121.0528, city: 'Quezon City', transfer: 'mrt3_cubao', fact: 'Connects Araneta City to MRT-3 via Gateway Mall.' },
  { id: 'lrt2_katipunan', name: 'Katipunan Station', line: 'LRT-2', color: '#a855f7', lat: 14.6309, lon: 121.0726, city: 'Quezon City', fact: 'The only underground station on the original LRT-2 line, serving UP & Ateneo.' },

  // MRT-3 (Blue)
  { id: 'mrt3_north', name: 'North Avenue Station', line: 'MRT-3', color: '#3b82f6', lat: 14.6521, lon: 121.0323, city: 'Quezon City', fact: 'Northern terminus of MRT-3 beside TriNoma and SM North EDSA.' },
  { id: 'mrt3_qave', name: 'Quezon Avenue Station', line: 'MRT-3', color: '#3b82f6', lat: 14.6426, lon: 121.0387, city: 'Quezon City', fact: 'Located at the EDSA–Quezon Ave interchange near Centris.' },
  { id: 'mrt3_cubao', name: 'Cubao Station (MRT-3)', line: 'MRT-3', color: '#3b82f6', lat: 14.6195, lon: 121.0511, city: 'Quezon City', transfer: 'lrt2_cubao', fact: 'Opened in 1999; central Quezon City hub linking to LRT-2.' },
  { id: 'mrt3_ortigas', name: 'Ortigas Station', line: 'MRT-3', color: '#3b82f6', lat: 14.5878, lon: 121.0567, city: 'Mandaluyong', fact: 'Serves Ortigas Center, ADB, and SM Megamall.' },
  { id: 'mrt3_guadalupe', name: 'Guadalupe Station', line: 'MRT-3', color: '#3b82f6', lat: 14.5673, lon: 121.0456, city: 'Makati', fact: 'Perched right beside the Pasig River and Guadalupe Bridge.' },
  { id: 'mrt3_ayala', name: 'Ayala Station', line: 'MRT-3', color: '#3b82f6', lat: 14.5491, lon: 121.0279, city: 'Makati', fact: 'Direct access to Ayala Center, Makati CBD, and BGC buses.' },
  { id: 'mrt3_taft', name: 'Taft Avenue Station', line: 'MRT-3', color: '#3b82f6', lat: 14.5376, lon: 121.0022, city: 'Pasay', transfer: 'lrt1_edsa', fact: 'Southern terminus of MRT-3, connected to LRT-1 EDSA Station.' }
];

export const LANDMARKS = [
  { id: 'intramuros', name: 'Intramuros (Walled City)', lat: 14.5896, lon: 120.9746, city: 'Manila', fact: 'Founded in 1571 at the mouth of the Pasig River, Intramuros is Manila’s historic 64-hectare walled core.' },
  { id: 'luneta', name: 'Rizal Park (Luneta)', lat: 14.5826, lon: 120.9787, city: 'Manila', fact: 'A 58-hectare urban park by Manila Bay, site of Jose Rizal’s monument and Kilometer Zero.' },
  { id: 'ust', name: 'University of Santo Tomas', lat: 14.6095, lon: 120.9896, city: 'Manila', fact: 'Founded in 1611, UST is Asia’s oldest existing university, anchoring España Boulevard.' },
  { id: 'ayala_triangle', name: 'Ayala Triangle Gardens', lat: 14.5570, lon: 121.0235, city: 'Makati', fact: 'A green oasis in the heart of Makati CBD, bounded by Ayala Ave, Makati Ave, and Paseo de Roxas.' },
  { id: 'bgc_high', name: 'Bonifacio High Street', lat: 14.5508, lon: 121.0504, city: 'Taguig (BGC)', fact: 'Pedestrian promenade in Bonifacio Global City, built on the former Fort Bonifacio military reserve.' },
  { id: 'qc_circle', name: 'Quezon Memorial Circle', lat: 14.6514, lon: 121.0493, city: 'Quezon City', fact: 'A 27-hectare national park and elliptical traffic circle featuring the 66-meter Art Deco pylon.' },
  { id: 'up_diliman', name: 'UP Diliman Academic Oval', lat: 14.6549, lon: 121.0685, city: 'Quezon City', fact: 'The 2.2-km tree-lined oval at the heart of the University of the Philippines’ flagship campus.' },
  { id: 'moa_bay', name: 'SM Mall of Asia Bayfront', lat: 14.5351, lon: 120.9822, city: 'Pasay', fact: 'Reclaimed bayfront promenade famous for Manila Bay sunset views along Seaside Boulevard.' }
];

function drawLine(grid, x0, y0, x1, y1, val, width = 1) {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    for (let ox = 0; ox < width; ox++) {
      for (let oy = 0; oy < width; oy++) {
        const tx = x0 + ox;
        const ty = y0 + oy;
        if (tx >= 1 && tx < MAP_W - 1 && ty >= 1 && ty < MAP_H - 1) {
          grid[ty][tx] = val;
        }
      }
    }
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}

export function buildManilaGrid() {
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(TILE_TYPE.CITY));
  const roadLabels = new Map(); // "x,y" -> road obj

  // 1. Manila Bay (West coast)
  for (let y = 0; y < MAP_H; y++) {
    const bayEdge = y < 48 ? 6 : 8 + Math.floor((y - 48) * 0.14);
    for (let x = 0; x < bayEdge; x++) {
      grid[y][x] = TILE_TYPE.WATER;
    }
  }

  // 2. Pasig River (winding East -> West)
  const riverWaypoints = [
    [14.555, 121.078], [14.565, 121.055], [14.569, 121.045],
    [14.582, 121.028], [14.593, 121.005], [14.596, 120.982], [14.595, 120.968]
  ];
  for (let i = 0; i < riverWaypoints.length - 1; i++) {
    const a = project(...riverWaypoints[i]);
    const b = project(...riverWaypoints[i + 1]);
    drawLine(grid, a.x, a.y, b.x, b.y, TILE_TYPE.WATER, 2);
  }

  // 3. Parks around landmarks
  for (const lm of LANDMARKS) {
    const p = project(lm.lat, lm.lon);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = p.x + dx;
        const ty = p.y + dy;
        if (tx > 1 && tx < MAP_W - 2 && ty > 1 && ty < MAP_H - 2 && grid[ty][tx] === TILE_TYPE.CITY) {
          grid[ty][tx] = TILE_TYPE.PARK;
        }
      }
    }
  }

  // 4. Main Roads (and Bridges where roads cross Pasig River)
  for (const road of ROADS) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = project(...road.points[i]);
      const b = project(...road.points[i + 1]);
      let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
      let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
      let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
      while (true) {
        if (x0 >= 1 && x0 < MAP_W - 1 && y0 >= 1 && y0 < MAP_H - 1) {
          grid[y0][x0] = grid[y0][x0] === TILE_TYPE.WATER ? TILE_TYPE.BRIDGE : TILE_TYPE.ROAD;
          roadLabels.set(`${x0},${y0}`, road);
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
      }
    }
  }

  // 5. Rail Lines & Stations
  const lines = ['LRT-1', 'LRT-2', 'MRT-3'];
  for (const lineName of lines) {
    const lineStations = STATIONS.filter((s) => s.line === lineName);
    for (let i = 0; i < lineStations.length - 1; i++) {
      const a = project(lineStations[i].lat, lineStations[i].lon);
      const b = project(lineStations[i + 1].lat, lineStations[i + 1].lon);
      let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
      let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
      let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
      while (true) {
        if (x0 >= 1 && x0 < MAP_W - 1 && y0 >= 1 && y0 < MAP_H - 1) {
          if (grid[y0][x0] === TILE_TYPE.CITY) grid[y0][x0] = TILE_TYPE.RAIL;
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
      }
    }
  }

  const projectedStations = STATIONS.map((s) => {
    const p = project(s.lat, s.lon);
    grid[p.y][p.x] = TILE_TYPE.STATION;
    return { ...s, x: p.x, y: p.y };
  });

  const projectedLandmarks = LANDMARKS.map((lm) => {
    const p = project(lm.lat, lm.lon);
    return { ...lm, x: p.x, y: p.y };
  });

  return { grid, roadLabels, stations: projectedStations, landmarks: projectedLandmarks };
}
