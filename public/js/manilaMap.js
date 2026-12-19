/**
 * Area 1: LRT Blumentritt Station — Blumentritt Road corner Rizal Avenue (Santa Cruz, Manila).
 * Detailed street-level 64 x 48 tilemap (1 tile ≈ 5 meters).
 */

export const MAP_W = 64;
export const MAP_H = 48;

export const TILE = {
  SIDEWALK: 0,
  ROAD: 1,
  CROSSWALK: 2,
  BUILDING: 3,
  MARKET: 4,
  LRT_PIER: 5,
  PNR_TRACK: 6,
  STATION: 7,
  TREE: 8
};

export const AREA_INFO = {
  id: 'blumentritt',
  name: 'Blumentritt × Rizal Avenue',
  district: 'Santa Cruz, Manila',
  spawn: { x: 25, y: 27 } // Right at the SW sidewalk corner of Rizal Ave & Blumentritt Rd
};

export const SPOTS = [
  {
    id: 'lrt_blumentritt',
    name: 'LRT-1 Blumentritt Station',
    category: 'Elevated Rail · Line 1',
    x: 29,
    y: 19,
    radius: 3.0,
    fact: 'Opened in 1984 as part of Manila’s original LRT-1, Blumentritt Station sits directly above Rizal Avenue and links commuters to PNR Blumentritt below.'
  },
  {
    id: 'rizal_avenue',
    name: 'Rizal Avenue (Avenida)',
    category: 'Main Arterial Road',
    x: 29,
    y: 34,
    radius: 2.5,
    fact: 'Named after Dr. Jose Rizal, Avenida Rizal was Manila’s premier commercial promenade before WWII and now carries the elevated LRT-1 viaduct.'
  },
  {
    id: 'blumentritt_road',
    name: 'Blumentritt Road',
    category: 'East–West Corridor',
    x: 16,
    y: 23,
    radius: 2.5,
    fact: 'Named after Ferdinand Blumentritt—the Austrian professor, ethnologist, and lifelong friend of Jose Rizal—linking Santa Cruz toward La Loma and España.'
  },
  {
    id: 'pnr_blumentritt',
    name: 'PNR Blumentritt Station',
    category: 'Commuter Rail · PNR',
    x: 47,
    y: 21,
    radius: 2.8,
    fact: 'Positioned along the historic 1892 Manila–Dagupan railway corridor, this ground-level station crosses Blumentritt Road just east of Rizal Avenue.'
  },
  {
    id: 'blumentritt_market',
    name: 'Blumentritt Public Market',
    category: 'Neighborhood Landmark',
    x: 38,
    y: 31,
    radius: 3.2,
    fact: 'One of North Manila’s busiest wet and dry markets, famous for fresh produce from Bulacan and Pampanga arriving via the nearby rail and bus routes.'
  },
  {
    id: 'jeepney_corner',
    name: 'Blumentritt–Rizal Corner',
    category: 'Transit Intersection',
    x: 26,
    y: 21,
    radius: 2.2,
    fact: 'A major transfer corner where jeepneys bound for Divisoria, Quiapo, Monumento, and Dimasalang meet LRT-1 commuters.'
  }
];

export const NPCS = [
  {
    id: 'lrt_guard',
    name: 'LRT Station Guard',
    x: 26,
    y: 20,
    dialogue: 'Northbound trains go to Monumento and Fernando Poe Jr.; Southbound heads to Carriedo, Taft, and Baclaran. Mind the steps up the concourse!'
  },
  {
    id: 'taho_vendor',
    name: 'Mang Ben (Taho Vendor)',
    x: 24,
    y: 27,
    dialogue: 'Mainit pa ang taho! This corner has been busy since the 1980s when the LRT viaduct was built right over Avenida.'
  },
  {
    id: 'pnr_flagman',
    name: 'PNR Crossing Flagman',
    x: 45,
    y: 25,
    dialogue: 'Watch both ways at the Blumentritt railroad crossing! PNR tracks here trace the old Manila–Dagupan line.'
  },
  {
    id: 'market_vendor',
    name: 'Aling Rosa (Market Stall)',
    x: 37,
    y: 28,
    dialogue: 'Welcome to Blumentritt Market! Named after Jose Rizal’s close friend Ferdinand Blumentritt.'
  }
];

export function buildBlumentrittGrid() {
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill(TILE.SIDEWALK));

  const fillRect = (x, y, w, h, val) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (xx >= 0 && xx < MAP_W && yy >= 0 && yy < MAP_H) {
          grid[yy][xx] = val;
        }
      }
    }
  };

  // 1. Rizal Avenue (North-South, x = 27..31)
  fillRect(27, 0, 5, MAP_H, TILE.ROAD);

  // 2. Blumentritt Road (East-West, y = 22..24)
  fillRect(0, 22, MAP_W, 3, TILE.ROAD);

  // 3. Secondary streets: Cavite St (north, y = 11..12), Antipolo St (south, y = 37..38), Leonor Rivera St (x = 41..42)
  fillRect(0, 11, MAP_W, 2, TILE.ROAD);
  fillRect(0, 37, MAP_W, 2, TILE.ROAD);
  fillRect(41, 0, 2, MAP_H, TILE.ROAD);

  // 4. Zebra Crosswalks at Rizal Ave x Blumentritt Rd
  fillRect(27, 21, 5, 1, TILE.CROSSWALK);
  fillRect(27, 25, 5, 1, TILE.CROSSWALK);
  fillRect(26, 22, 1, 3, TILE.CROSSWALK);
  fillRect(32, 22, 1, 3, TILE.CROSSWALK);

  // 5. Elevated LRT-1 Viaduct Piers along Rizal Ave median (x = 29)
  for (let y = 3; y < MAP_H; y += 6) {
    if (y < 20 || y > 26) grid[y][29] = TILE.LRT_PIER;
  }

  // 6. LRT-1 Blumentritt Station footprint (straddling Rizal Ave north of Blumentritt Rd, y = 16..20, x = 26..32)
  fillRect(27, 16, 5, 5, TILE.STATION);
  // Station sidewalk stairs on West & East
  grid[19][26] = TILE.STATION;
  grid[19][32] = TILE.STATION;

  // 7. PNR Tracks (North-South / slight east of Leonor Rivera, x = 47..48)
  fillRect(47, 0, 2, MAP_H, TILE.PNR_TRACK);
  // Keep Blumentritt, Cavite, Antipolo road crossings passable
  fillRect(47, 22, 2, 3, TILE.ROAD);
  fillRect(47, 11, 2, 2, TILE.ROAD);
  fillRect(47, 37, 2, 2, TILE.ROAD);
  // PNR Blumentritt Station platform
  fillRect(45, 19, 2, 3, TILE.STATION);

  // 8. Blumentritt Public Market (SE block between Rizal Ave & Leonor Rivera, y = 28..35, x = 34..40)
  fillRect(34, 29, 6, 6, TILE.MARKET);

  // 9. Neighborhood Buildings (with sidewalks around every block!)
  // NW Quadrant
  fillRect(4, 3, 8, 6, TILE.BUILDING);
  fillRect(15, 3, 9, 6, TILE.BUILDING);
  fillRect(4, 14, 9, 6, TILE.BUILDING);
  fillRect(16, 14, 8, 6, TILE.BUILDING);
  // SW Quadrant
  fillRect(4, 27, 8, 7, TILE.BUILDING);
  fillRect(15, 27, 9, 7, TILE.BUILDING);
  fillRect(4, 40, 10, 5, TILE.BUILDING);
  fillRect(17, 40, 7, 5, TILE.BUILDING);
  // NE Quadrant
  fillRect(34, 3, 5, 6, TILE.BUILDING);
  fillRect(34, 14, 5, 6, TILE.BUILDING);
  fillRect(51, 3, 9, 6, TILE.BUILDING);
  fillRect(51, 14, 9, 6, TILE.BUILDING);
  // SE Quadrant
  fillRect(51, 27, 9, 8, TILE.BUILDING);
  fillRect(34, 40, 6, 5, TILE.BUILDING);
  fillRect(51, 40, 9, 5, TILE.BUILDING);

  // 10. Street Trees
  const trees = [
    [25, 15], [25, 29], [33, 15], [33, 27],
    [13, 21], [13, 25], [20, 21], [20, 25],
    [44, 15], [44, 29]
  ];
  for (const [tx, ty] of trees) {
    if (grid[ty]?.[tx] === TILE.SIDEWALK) grid[ty][tx] = TILE.TREE;
  }

  return { grid, spots: SPOTS, npcs: NPCS };
}
