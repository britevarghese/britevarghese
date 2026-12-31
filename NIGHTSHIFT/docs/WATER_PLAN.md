# Boats and ships of Kerala: the plan

The rule for all of it: **nothing floats about for show.** Every boat has a home, a reason, a crew and a time to be somewhere. If it carries people, those people
came to the jetty from somewhere and go on to somewhere.

Today the game has three boat models that wander, and one country boat you can hire. This plan replaces that.

## 1. What is really there

From the open map (OpenStreetMap, the same source as the game's roads): 267 ferry lines, 474 jetties, 36 described services with their stops, 24 boat yards, about 20
fishing harbours, the docks and the lighthouses. Sizes and numbers are from published reports, noted where used. Where a real timetable couldn't be found the
game works one out from the distance and the boat's speed, and does not call it the official one.

| Where | What runs there |
|---|---|
| **Kannur** | Azhikkal - Mattul ferry (1.1 km); Parassinikkadavu - Azhikkal boat; Parassinikkadavu and Pazhayangadi jetties, water taxi; Anjarakkandy river - Dharmadam; Kavvayi backwater; harbours Ayikkara (Mopla Bay), Thalai, Azhikkal |
| **Kasaragod** | Valiyaparamba backwater, Kottappuram houseboats, Madakkara and Kasaragod harbours |
| **Kozhikode, Malappuram** | Beypore port (ships for Lakshadweep, the wooden *uru*), Chaliyam vehicle ferry, harbours Puthiyappa, Vellayil, Tanur, Ponnani |
| **Kochi** | Water Metro (High Court - Vypin, - Fort Kochi, - South Chittoor - Eloor - Cheranalloor, Vyttila - Kakkanad); government boats Ernakulam - Fort Kochi - Vypin - Mulavukad - Eloor - Kadamakkudy; vehicle ferry Fort Kochi - Vypin; container terminal; cruise berth; Lakshadweep jetty; Navy jetties; shipyard; tourist boats |
| **Alappuzha, Kottayam** | Alappuzha - Kottayam, - Nedumudi, - Kavalam, Muhamma - Kumarakom, Vaikom; houseboats at Punnamada and Kumarakom; vehicle rafts (*junkar*); small crossings (*kadathu*) in every village |
| **Kollam** | Ashtamudi and Munroe island boats, Neendakara and Vaddy harbours, Kollam port |
| **Thiruvananthapuram** | Vizhinjam container port and fishing harbour, Muthalappozhi, Kovalam |

## 2. The boats, and what each is for

| Boat | Size | Its reason | Who's aboard |
|---|---|---|---|
| Speed boat | 6 m, about 45-60 km/h | hired out at resorts and jetties; **yours to drive** | you; families on rides, with life jackets |
| Water taxi | 8 m, 30 km/h (175 hp) | called to a jetty | up to 10 |
| Country boat with outboard | 9 m | fishing, goods, sand, a family's own | 1-4 |
| Kadathu (crossing boat) | 9 m | carries people over the river, back and forth, all day | boatman, up to 12, a bicycle |
| Junkar | 14 m | two hulls with a deck: cars and scooters where there's no bridge | 3 cars and their people |
| Government passenger boat | 20 m, 10-15 km/h | the bus of the backwaters, by timetable | driver, lascar, conductor, 75-100 people |
| Water Metro | 24 m catamaran, 10 knots, electric | Kochi's islands to the metro | 100, half of them seated |
| Vehicle ferry (Ro-Ro) | 27 x 8.3 m | Fort Kochi - Vypin: cars, lorries, scooters, people. **Drive your car on** | up to 18 cars |
| Houseboat (*kettuvallam*) | 20-25 x 4.5 m | guests for a night: out about noon, moored by dusk, lamps lit | crew of 3, a family |
| Shikara, tourist boat | 8 / 18 m | an hour round the lake or harbour | tourists |
| Fibre fishing boat | 9 m | nets near the shore, out before dawn, back by morning | 3-5 fishermen |
| Ring-seine boat (*thangu vallam*) | 20-25 m | the big net, out and back the same day | 30-40 men |
| Trawler | 15-20 m | days at sea; **tied up in the monsoon ban (June and July)** | 6-10 |
| *Uru* | 35-45 m | Beypore's wooden ship, cargo for the islands and the Gulf | crew |
| Lakshadweep ship | about 120 m | Kochi and Beypore to the islands, 14-18 hours | hundreds, with luggage and goods |
| Container ship, small and giant | 180 m / 400 m | Vallarpadam / Vizhinjam; cranes work while she's in | crew |
| Tanker, bulk carrier | 180-240 m | oil for the Kochi refinery, coal, cement | crew |
| Cruise ship | 290 m | some days in the season at Kochi: buses wait for the guests | thousands |
| Tug, pilot launch, dredger | 12-30 m | bring every ship in and out; keep the channel deep | crew |
| Navy, Coast Guard | 25-150 m | Kochi: at the jetties, patrols out and back | crew on deck |
| Marine police, fisheries rescue | 10 m | patrol; **come after you if you steal a boat** | officers |
| Snake boat (*chundan*) | 30-40 m | practice in July, the races in August | about 100 rowers |

## 3. How it works

1. **Lines.** A build step takes the ferry lines and their stops, joins them, checks each one against the game's own water all the way (no boat over a sandbank or
   through a pier) and stores them in one small file. Every boat of the day is somewhere on its line by the clock, as the trains already are: leave and come back
   an hour later, and the boat is an hour further on.
2. **Jetties.** Each stop gets what the real kind has: concrete steps and a shelter with the name board (Malayalam and English) for a village; a pontoon, gangway,
   gates and ticket room for the Water Metro; a ramp with a barrier for the vehicle ferry; bollards, a lamp, a lifebuoy.
3. **Passengers.** People walk to the jetty before their boat, buy a ticket, wait on the bench, step aboard when it has tied up, sit or stand, and get off where
   they were going. Morning: to school, work and market. Evening: home. The people who have a life in the game (home, family, job) use boats where that's the way.
4. **Connections.** A stop knows what else is there: Vyttila has the metro, the bus stand and the Water Metro; Ernakulam jetty the city buses; Fort Kochi the ferry
   and buses; Muhamma and Kumarakom the road buses; Beypore the Chaliyam ferry. The boards show the next boat *and* the next bus or train, and the phone's map plans a way with all of them.
5. **You.** Walk on with a ticket and ride, standing, sitting or at the rail. Drive on to the Ro-Ro or a junkar. Hire a speed boat, take a boat of your own, steal one.
6. **Water.** Weight, lift and slam: a speed boat rises on to the plane, leans into a turn and jumps a ship's wake; a ferry takes its time to stop. Every hull pushes a
   wake its own size and throws spray by its speed. Boats give way: small to large, and to the right, and slow down near jetties and people bathing.
7. **Sound and light.** Outboard, diesel thump, electric hum, ship's horn; at night red and green side lights, white stern and mast lights, lit cabins.
8. **All computers.** Far ships are one drawing each, near ones get their detail; people aboard are drawn with the same shared method as on trains. The aim for every
   quality level: no more than 5 % slower at a jetty than now, measured before each release.

## 4. In which order

| Step | What | Release |
|---|---|---|
| 0 | The shops, tested and out | 1.23.0 |
| 1 | The water itself: wake, spray, foam, small ripples, river colour, the banks mirrored. **Speed boat you drive**, with real hull physics; hire places | 1.24.0 |
| 2 | Passenger lines with timetable, jetties and passengers: **Kannur first**, then Kochi with the Water Metro and the vehicle ferry, Kuttanad, Kollam; small crossings and junkars | 1.25.0 |
| 3 | Connections: boards, life in the game by boat, the phone's journey planner over bus, train, metro and boat | 1.25.x |
| 4 | Fishing harbours: fleets that leave and come home, the catch landed and sold, the monsoon ban | 1.26.0 |
| 5 | Ships: Lakshadweep, containers with cranes, tankers, uru, tugs and pilots, cruise, Navy and Coast Guard | 1.27.0 |
| 6 | Houseboats, shikaras, snake boat races, marine police and chases on the water | 1.28.0 |

Each step is a playable release of its own, tested as the others are.

## 5. How it's checked

- Every line sailed end to end by a test: never aground, never through a bridge pier or another boat, on time at every stop.
- Every jetty stood on: reachable on foot from a road, no step over 25 cm, name right, someone waiting at rush hour.
- Fifty passengers followed from door to door.
- Cost at Azhikkal, Ernakulam jetty and Punnamada on every quality level against the release before.

## 6. What it won't be

- The real printed timetables, except where an open source has them.
- Exact copies of named ships or company logos: the kinds and sizes are real, private names are made up. Public services keep their names.
- The open sea beyond the map: ships for the islands sail out of sight and are away for their real time.
