// How hard each of the open world's trails is (a trail's `hard`, 1 to 5: world/Obstacles.js): how many obstacles it
// has and how big they are. A trail not listed is an easy one, a farm track or a link between roads, with none.
//   1 easy       a two-track any car with some clearance drives
//   2 moderate   low ledges, shallow washouts and mud, rollers: four-wheel drive
//   3 hard       ledges to 25 cm, rocks and logs to climb, axles crossed up: low range
//   4 severe     ledges to 37 cm, deep gullies and mud holes, tilted shelves: pick every line
//   5 extreme    ledges to half a metre and boulders: lockers and big tyres, or the winch
export const TRAIL_HARD = {
  // (the Wilds, world/maps/wilds.js: no easy ones)
  mudwater: { 'Mudwater Road': 2, 'Esker Track': 2, 'Drowned Road': 3, 'Blackwater Traverse': 4, 'Widow Ford Track': 3, "Sawyer's Track": 3, 'Riverbed Run': 3, 'Swallow Loop': 4, 'Pits Track': 3, 'Knoll Climb': 3, 'Knoll Back Track': 2, 'Alder Track': 3, 'North Woods Track': 2, 'Heron Track': 4 },
  timberfall: { 'Timber Road': 2, 'Creekbed Crawl': 5, 'Skidder Hill': 4, "Devil's Steps": 5, 'The Widowmaker': 4, 'Sidehill Track': 3, 'South Fork Track': 2, 'Cutover Loop': 3, 'Backwoods Track': 3, 'North Ridge Track': 3, 'East Ridge Track': 3 },
  highfell: { 'Fell Road': 2, 'Peat Hags': 4, 'Shelf Road': 3, 'Summit Push': 4, 'Tarn Track': 3, 'East Top Track': 3, 'Col Track': 4, 'Scree Shoot': 5, 'Low Fell Track': 2, 'West Gill Track': 3 },
  redledges: { 'Ledge Road': 2, 'The Narrows': 4, 'Fin Ride': 3, 'Broken Stairs': 5, 'High Shelf Track': 3, 'Dune Run': 3, 'Bowl Track': 3, 'Pan Track': 2, 'North Rim Track': 3, 'Domes Track': 3, 'Red Flats Track': 3 },
  coast: { 'Ridge Track': 2 },
  ghat: { 'Kundalika River Track': 3 },
  kerala: { 'Kurinji Jeep Track': 2, 'High Range Track': 3, 'North Peak Track': 4, 'Thoovanam Top Track': 3, 'Anapara Track': 3, 'Paddy and Rubber Track': 2, 'Reservoir Track': 2, 'Monsoon Nala': 4 },
  pass: { 'Cairn Ridge Trail': 4 },
  ashwood: { 'Summit Trail': 2, 'Mirror Lake Trail': 2, 'Bog Loop': 3, 'Rock Garden Trail': 4, 'Pinecrest Trail': 3, 'Ridge Run': 3, 'Gorge Track': 4, 'South Meadows': 2, 'Crag Staircase': 5, 'Windfall Trail': 4 },
  borli: { 'Supegaon Lake Track': 2 },
  tableland: { 'Ridge Track': 3 },
  windfarm: { 'West Ridge Track': 2 },
  glen: { 'Pinecrest Trail': 3, 'Glen Head Track': 3 },
  deccan: { 'Farm Track West': 2, 'Boulder Nala': 5 },
  taiga: { 'Bearwood Ford Track': 2, 'Blackwater Track': 3, 'Lookout Track': 3, 'Deep Ford Track': 3, 'Muskeg Trail': 4, 'Old Skid Road': 4 },
  canyon: { 'Gorge Track': 2, 'Ledge Road': 2, 'Rim Track': 4, 'Chimneys Road': 3, 'Hidden Creek Track': 3, 'Red Pool Track': 4, 'Slickrock Loop': 5 },
};

// (the maps whose trails run through woods: fallen trunks across them)
const WOODS = new Set(['pass', 'ashwood', 'forest', 'glen', 'taiga', 'kerala', 'ghat', 'deccan']);

/** A region's map with its trails' hardness on them. */
export function rated(id, map) {
  const T = TRAIL_HARD[id];
  if (!T || !map.trails) return map;
  return { ...map, trailWoods: map.trailWoods ?? WOODS.has(id), trails: map.trails.map((t) => (T[t.name] ? { ...t, hard: T[t.name] } : t)) };
}
