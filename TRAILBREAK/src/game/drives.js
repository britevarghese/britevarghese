// Made by tools/drives.mjs: where the people drive to, by map and by whose truck it is (the building it stands at): the
// places that every truck they might have there has been driven to from there and back, by game/Pilot.js alone.
export const DRIVES = {
  ashwood: {
    'station -40,395': ['Cattail Bog', 'Summit Ford', 'East Ford', 'Mirror Lake Shore'],
    'garage -95,405': ['Cattail Bog', 'Summit Ford', 'Mirror Lake Shore', 'East Ford'],
    'cabin -462,468': ['Mirror Lake Shore', 'Summit Ford', 'Cattail Bog', 'East Ford'],
    'cabin 330,822': ['Cattail Bog'],
  },
  canyon: {
    'station 822,350': ['Hidden Pool', 'Hidden Creek', 'Rim Lookout'],
    'cabin 856,372': ['Hidden Pool', 'Hidden Creek', 'Rim Lookout'],
    'cabin 852,336': ['Hidden Pool', 'Hidden Creek', 'Rim Lookout'],
  },
  coast: {
    'station -1824,-819': ['Kashid Village', 'Kashid Beach', 'Rocky Point', 'First Hairpin'],
    'garage -1808,-777': ['Kashid Village', 'Kashid Beach', 'First Hairpin', 'Rocky Point'],
  },
  highfell: {
    'station -90,470': ['Fell Gate'],
  },
  kerala: {
    'station 52,40': ['Paddy Fields', 'Chai Kada', 'Thoovanam Pool', 'Kadavu Ford'],
    'garage 12,46': ['Paddy Fields', 'Chai Kada', 'Kadavu Ford', 'Thoovanam Pool'],
    'teafactory 64,-666': ['Vadakku Peak', 'Thoovanam Top', 'Shola Forest'],
  },
  maw: {
    'station -640,-250': ['North Rim', 'Breaker Hill'],
    'garage -667,-252': ['North Rim'],
  },
  mudwater: {
    'station 255,580': ['Camp Ford', 'Tower Knoll', 'The Drowned Wood', 'Old Mill'],
    'garage 281,584': ['Camp Ford', 'Tower Knoll', 'The Drowned Wood', 'The Pits'],
    'sawmill 640,-190': ['The Drowned Wood', 'Stone Run'],
    'cabin 221,596': ['The Pits'],
  },
  redback: {
    'station -560,60': ['Rope Hill Foot'],
    'garage -588,58': ['Rope Hill Foot', 'West Gate'],
  },
  redledges: {
    'station 170,640': ['The Bowl', 'The Narrows', 'The Pan'],
    'garage 176,606': ['The Bowl', 'The Narrows', 'The Pan'],
  },
  taiga: {
    'station 150,410': ['Bearwood Ford', 'Bearwood Shallows', 'Log Landing', 'Boulder Field'],
    'sawmill 70,455': ['Bearwood Ford', 'Bearwood Shallows', 'Deep Ford', 'Log Landing'],
    'cabin 222,380': ['Bearwood Ford', 'Bearwood Shallows', 'Boulder Field', 'Log Landing'],
    'cabin -720,550': ['Deep Ford', 'The Mud Pit'],
  },
  tailings: {
    'station -60,545': ['Pit View'],
    'garage -87,543': ['Pit View'],
  },
  timberfall: {
    'station -430,120': ['Creek Crossing'],
    'sawmill -482,122': ['Creek Crossing'],
    'cabin -406,90': ['Creek Crossing'],
  },
};
