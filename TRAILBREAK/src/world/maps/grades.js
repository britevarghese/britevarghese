// How hard each of the open world's trails is (a trail's `hard`, 1 to 6: world/Obstacles.js): how many obstacles it
// has and how big they are. A trail not listed is an easy one, a farm track or a link between roads, with none.
//   1 easy       a two-track any car with some clearance drives
//   2 moderate   low ledges, shallow washouts and mud, rollers: four-wheel drive
//   3 hard       ledges to 25 cm, rocks and logs to climb, axles crossed up: low range
//   4 severe     ledges to 37 cm, deep gullies and mud holes, tilted shelves: pick every line
//   5 extreme    ledges to half a metre and boulders: lockers and big tyres, or the winch
//   6 ultra pro  mud with no bottom, trenches deeper than an axle, clay at the edge of what mud tyres hold: a truck built
//                for it, and the winch as well
export const TRAIL_HARD = {
  // (the Wilds, world/maps/wilds.js: no easy ones)
  mudwater: { 'Mudwater Road': 2, 'Esker Track': 2, 'Drowned Road': 3, 'Blackwater Traverse': 4, 'Widow Ford Track': 4, "Sawyer's Track": 3, 'Riverbed Run': 4, 'Swallow Loop': 4, 'Pits Track': 3, 'Knoll Climb': 3, 'Knoll Back Track': 2, 'Alder Track': 3, 'North Woods Track': 2, 'Heron Track': 4 },
  timberfall: { 'Timber Road': 2, 'Creekbed Crawl': 5, 'Skidder Hill': 4, "Devil's Steps": 5, 'The Widowmaker': 4, 'Sidehill Track': 3, 'South Fork Track': 2, 'Cutover Loop': 3, 'Backwoods Track': 3, 'North Ridge Track': 3, 'East Ridge Track': 3 },
  highfell: { 'Fell Road': 2, 'Peat Hags': 4, 'Shelf Road': 3, 'Summit Push': 4, 'Tarn Track': 3, 'East Top Track': 3, 'Col Track': 4, 'Scree Shoot': 5, 'Low Fell Track': 2, 'West Gill Track': 3 },
  redledges: { 'Ledge Road': 2, 'The Narrows': 4, 'Fin Ride': 3, 'Broken Stairs': 5, 'High Shelf Track': 3, 'Dune Run': 3, 'Bowl Track': 3, 'Pan Track': 2, 'North Rim Track': 3, 'Domes Track': 3, 'Red Flats Track': 3 },
  // (Ultra Pro, world/maps/ultra.js: nothing under a 4)
  maw: { 'Drown Road': 4, 'The Throat': 6, 'Sinkers Line': 6, 'Corduroy': 5, 'Rim Track': 4, 'Pithead Track': 4, 'Gullet Climb': 6, 'Breaker Hill': 5, 'Breaker Back Track': 4, 'Hungry Mile': 6, 'Leech Run': 5, 'Fellers Track': 4 },
  redback: { 'Timber Drag': 4, 'Seven Gullies': 6, 'Grease Pole': 6, 'Rope Hill': 6, 'Rope Hill Foot': 4, 'Spine Track': 4, 'The Slip': 5, 'Slip Foot Track': 4, 'Red Run': 5, 'Elephant Walk': 5, 'East Bank Track': 4, 'Gullies End': 4, 'Landing Loop': 4 },
  tailings: { 'Pit Road': 4, 'Haul Loop': 4, 'Flooded Cut': 6, 'Down the Hole': 5, 'Highwall': 6, 'The Slurry': 6, 'Dam Crest': 4, 'Spoil Ridge': 5, 'Back Way': 4, 'Overlook': 5 },
  // (Frostline, world/maps/frost.js: graded for what grip there is as much as for what lies on them)
  glasslake: { 'Ice Road': 3, 'Shore Road': 2, 'The Ring': 3, 'Ring Link': 2, 'Pressure Ridge': 5, "Trapper's Trail": 3, 'Overflow': 5, 'Frostbite': 5, 'Frostbite Back': 3, 'Pass Road': 2, 'Unbroken': 5, 'North River Track': 3 },
  whitehorn: { 'Whitehorn Pass': 3, 'Glacier Road': 4, 'Blue Wall': 5, 'Wall Foot Track': 3, 'Crevasse Field': 5, 'Hut Track': 3, 'Summit Ridge': 4, 'Summit Drop': 4, 'Avalanche Alley': 4, 'Powder Bowl': 5, 'Forest Loop': 3 },
  // (Sunhammer, world/maps/dunes.js)
  sandsea: { 'North Corridor': 2, 'Crest Line': 4, 'The Anvil': 5, 'Anvil Drop': 4, 'The Bowls': 4, 'Old Well Track': 2, 'Fesh Fesh': 5, 'South Dunes': 3 },
  kettle: { 'West Shore': 2, 'Thin Crust': 5, 'Wadi Run': 3, 'Camel Steps': 5, 'The Hamada': 3, 'Arch Trail': 3, 'North Pass': 3, 'Mesa Track': 2 },
  // (the rainforest, world/maps/kaadu.js)
  kaadu: { 'Ranger Road': 2, 'Low Road': 2, 'Elephant Walk': 4, 'Salt Lick Track': 2, 'Bamboo Track': 3, 'Ridge Trail': 3, 'East Hills Track': 3, 'Riverbed': 5, "Tusker's Wallow": 5 },
  // (the high pass, world/maps/norbu.js)
  norbu: { 'Valley Road': 1, 'The Loops': 2, 'The Balcony': 2, 'The Old Road': 5, 'Nala Track': 4, 'Yak Track': 3, 'Gompa Track': 2, 'Frozen Lake': 3, 'North Shore': 3, 'Cairn Steps': 5 },
  // (the volcano, world/maps/cinder.js)
  cinder: { 'Station Road': 1, 'Black Sands': 2, 'The Spiral': 3, 'Rim Road': 3, 'Ash Slide': 5, 'The Clinkers': 4, 'The Rift': 4, 'North Road': 2, 'Steam Valley': 3, 'The Roof': 4, 'Little Sister': 5 },
  // (the tide's country, world/maps/slackwater.js)
  slackwater: { 'North Road': 1, 'Bund Road': 1, 'Landing Road': 2, 'The Flats': 3, "Boatman's Ford": 4, 'Tiger Track': 4, 'Spit Road': 2, 'Oyster Bar': 3, 'Mudlark': 5 },
  // (the open pit, world/maps/goliath.js)
  goliath: { 'Rim Track': 2, 'Bench Six': 4, 'Old Ramp': 5, 'Shot Rock': 4, 'Tip Head': 3, 'Belt Road': 2, 'East Tip': 3, 'The Sump': 4 },
  // (the plains, world/maps/ngurumo.js: as they are dry)
  ngurumo: { 'Camp Road': 1, 'Plains Road': 2, 'Simba Track': 3, 'The Crossing': 2, 'Black Cotton': 3, 'Fever Road': 3, 'Baobab Track': 2, 'Escarpment': 5, 'The Korongo': 4, 'Korongo Way Out': 2 },
  // (the crawling valley, world/maps/inchworm.js: its rock is bigger than these numbers mean elsewhere, map.crawl)
  inchworm: { 'Valley Road': 1, 'Cedar Loop': 2, 'Green Line': 2, 'Blue Line': 3, Slickrock: 3, 'Red Line': 4, 'Black Line': 5, Inchworm: 6 },
  coast: { 'Ridge Track': 2 },
  ghat: { 'Kundalika River Track': 3 },
  kerala: { 'Kurinji Jeep Track': 2, 'High Range Track': 3, 'North Peak Track': 4, 'Thoovanam Top Track': 3, 'Anapara Track': 3, 'Paddy and Rubber Track': 2, 'Reservoir Track': 2, 'Monsoon Nala': 4 },
  pass: { 'Cairn Ridge Trail': 4 },
  ashwood: { 'Summit Trail': 2, 'Mirror Lake Trail': 2, 'Bog Loop': 3, 'Rock Garden Trail': 4, 'Pinecrest Trail': 3, 'Ridge Run': 3, 'Gorge Track': 4, 'South Meadows': 2, 'Crag Staircase': 5, 'Windfall Trail': 4 },
  borli: { 'Supegaon Lake Track': 2, 'Borli Ridge Track': 3 },
  forest: { 'Cairn Saddle Track': 3 },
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
