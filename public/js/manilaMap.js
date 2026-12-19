/**
 * Real-world OpenStreetMap-aligned Spots & NPCs for Area 1: Blumentritt x Rizal Ave.
 * Coordinates match public/data/blumentritt-osm.json (2400 x 2100 world).
 */

export const SPOTS = [
  {
    id: 'lrt_blumentritt',
    name: 'LRT-1 Blumentritt Station',
    category: 'Elevated Rail · Line 1',
    x: 1068,
    y: 1045,
    radius: 75,
    fact: 'Opened in 1984 as part of Manila’s original LRT-1, Blumentritt Station sits directly above Rizal Avenue and connects commuters to PNR Blumentritt.'
  },
  {
    id: 'jeepney_corner',
    name: 'Blumentritt × Rizal Avenue',
    category: 'Main Intersection',
    x: 992,
    y: 1085,
    radius: 70,
    hidePin: true,
    fact: 'One of North Manila’s busiest transit corners—linking Avenida Rizal (north–south) with Blumentritt Road (east–west toward La Loma and España).'
  },
  {
    id: 'pnr_blumentritt',
    name: 'PNR Blumentritt Station',
    category: 'Commuter Rail · PNR',
    x: 1267,
    y: 1075,
    radius: 75,
    fact: 'Positioned along the historic 1892 Manila–Dagupan railway corridor, this ground-level station crosses Blumentritt Road just east of Rizal Avenue.'
  },
  {
    id: 'obrero_market',
    name: 'Obrero / Blumentritt Market',
    category: 'Neighborhood Market',
    x: 1435,
    y: 908,
    radius: 80,
    fact: 'Bustling North Manila market district near Blumentritt and Oroquieta, famous for fresh produce arriving from Central Luzon.'
  },
  {
    id: 'san_roque',
    name: 'San Roque de Manila Parish',
    category: 'Historic Landmark',
    x: 1214,
    y: 765,
    radius: 80,
    fact: 'Historic parish along Cavite Street in Santa Cruz, serving the Blumentritt and Rizal Avenue community.'
  },
  {
    id: 'rizal_ave_north',
    name: 'Rizal Avenue (Avenida)',
    category: 'Main Arterial Road',
    x: 1041,
    y: 520,
    radius: 75,
    hidePin: true,
    fact: 'Named after Dr. Jose Rizal, Avenida Rizal was Manila’s premier pre-war commercial spine and now carries the elevated LRT-1 viaduct.'
  }
];

export const NPCS = [
  {
    id: 'taho_vendor',
    name: 'Mang Ben (Taho Vendor)',
    x: 975,
    y: 1110,
    dialogue: 'Mainit pa ang taho! You’re standing right at Blumentritt corner Rizal Avenue—real OpenStreetMap streets all around you.'
  },
  {
    id: 'lrt_guard',
    name: 'LRT Station Guard',
    x: 1068,
    y: 1020,
    dialogue: 'LRT-1 runs overhead along Rizal Avenue. Walk east on Blumentritt Road to see the PNR railroad crossing!'
  },
  {
    id: 'pnr_flagman',
    name: 'PNR Crossing Flagman',
    x: 1267,
    y: 1105,
    dialogue: 'Watch the diagonal PNR tracks! This corridor traces the historic 1892 Manila–Dagupan railway.'
  },
  {
    id: 'market_vendor',
    name: 'Aling Rosa (Market)',
    x: 1420,
    y: 940,
    dialogue: 'Welcome to the Blumentritt & Obrero market area! Named after Ferdinand Blumentritt, Jose Rizal’s close friend.'
  }
];
