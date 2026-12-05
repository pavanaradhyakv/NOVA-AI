export interface CelestialBody {
  id: string;
  name: string;
  kind: 'star' | 'planet' | 'moon' | 'dwarf';
  color: string;
  massKg: number;
  radiusKm: number;
  gravityMs2: number;
  orbitalPeriodDays: number;
  distanceFromSunAu: number; // 0 for Sun / Moon uses Earth's 1.000 AU in heliocentric refs
  dayLengthHours: number;
  meanTempC: number;
  moonsCount: number;
  atmosphere: string;
  summary: string;
  highlights: string[];
  notableMissions: string[];
  hasRings?: boolean;
}

export const G_CONST = 6.6743e-11;
export const AU_METERS = 1.495978707e11;
export const MU_SUN = 1.32712440018e20;
export const G0 = 9.80665;
export const C_LIGHT = 299792458;

export const CELESTIAL_BODIES: Record<string, CelestialBody> = {
  sun: {
    id: 'sun',
    name: 'Sun',
    kind: 'star',
    color: '#FBBF24',
    massKg: 1.9885e30,
    radiusKm: 696340,
    gravityMs2: 274.0,
    orbitalPeriodDays: 0,
    distanceFromSunAu: 0,
    dayLengthHours: 609.12,
    meanTempC: 5505,
    moonsCount: 0,
    atmosphere: '73% Hydrogen, 25% Helium plasma',
    summary:
      'A G2V main-sequence star holding 99.86% of the Solar System’s mass and driving planetary orbits and space weather.',
    highlights: [
      'Core temperature reaches ~15 million °C, fusing 600 million tonnes of hydrogen per second.',
      'Sunlight takes 8 minutes 20 seconds to travel 1 AU to Earth.',
      'Escape velocity from the solar photosphere is 617.7 km/s.',
    ],
    notableMissions: ['Parker Solar Probe', 'Solar Orbiter', 'Aditya-L1', 'SOHO'],
  },
  mercury: {
    id: 'mercury',
    name: 'Mercury',
    kind: 'planet',
    color: '#A8A29E',
    massKg: 3.301e23,
    radiusKm: 2439.7,
    gravityMs2: 3.7,
    orbitalPeriodDays: 87.97,
    distanceFromSunAu: 0.387,
    dayLengthHours: 1407.6,
    meanTempC: 167,
    moonsCount: 0,
    atmosphere: 'Ultra-thin exosphere (O₂, Na, H₂, He, K)',
    summary:
      'The innermost and smallest major planet, locked in a 3:2 spin-orbit resonance with an oversized iron core.',
    highlights: [
      'Reaching Mercury requires surprisingly high delta-v because spacecraft must shed huge solar orbital velocity.',
      'Surface swings from -180 °C at night to +430 °C in daylight.',
      'Permanently shadowed polar craters harbor water ice.',
    ],
    notableMissions: ['Mariner 10', 'MESSENGER', 'BepiColombo'],
  },
  venus: {
    id: 'venus',
    name: 'Venus',
    kind: 'planet',
    color: '#EAB308',
    massKg: 4.867e24,
    radiusKm: 6051.8,
    gravityMs2: 8.87,
    orbitalPeriodDays: 224.7,
    distanceFromSunAu: 0.723,
    dayLengthHours: 5832.5,
    meanTempC: 464,
    moonsCount: 0,
    atmosphere: '96.5% CO₂, 3.5% N₂ (92 bar surface pressure)',
    summary:
      'Earth’s near-twin in size and gravity, shrouded in sulfuric acid clouds with a runaway greenhouse surface hotter than Mercury.',
    highlights: [
      'Rotates backwards (retrograde) so slowly that a sidereal day is longer than its year.',
      'At ~52 km altitude, temperature (~30 °C) and pressure (~1 bar) are remarkably Earth-like.',
      'Lowest heliocentric transfer delta-v from Earth of any planet (~2.50 km/s departure).',
    ],
    notableMissions: ['Venera 7 & 13', 'Magellan', 'Akatsuki', 'VERITAS / DAVINCI'],
  },
  earth: {
    id: 'earth',
    name: 'Earth',
    kind: 'planet',
    color: '#38BDF8',
    massKg: 5.972e24,
    radiusKm: 6371,
    gravityMs2: 9.81,
    orbitalPeriodDays: 365.25,
    distanceFromSunAu: 1.0,
    dayLengthHours: 24,
    meanTempC: 15,
    moonsCount: 1,
    atmosphere: '78% N₂, 21% O₂, 0.9% Ar, 0.04% CO₂ (1.013 bar)',
    summary:
      'Our home world and reference baseline (1 AU, 1 g₀) with liquid oceans, plate tectonics, and a protective magnetosphere.',
    highlights: [
      'Low Earth Orbit (400 km) travels at 7.67 km/s with a 92.6-minute orbital period.',
      'Geostationary orbit sits at 35,786 km altitude.',
      'Reaching LEO from the surface typically budgets 9.3–9.6 km/s delta-v due to gravity and drag losses.',
    ],
    notableMissions: ['ISS', 'Hubble', 'Landsat', 'Copernicus Sentinel'],
  },
  moon: {
    id: 'moon',
    name: 'Moon',
    kind: 'moon',
    color: '#CBD5E1',
    massKg: 7.342e22,
    radiusKm: 1737.4,
    gravityMs2: 1.62,
    orbitalPeriodDays: 27.32,
    distanceFromSunAu: 1.0,
    dayLengthHours: 655.7,
    meanTempC: -23,
    moonsCount: 0,
    atmosphere: 'Vacuum / tenuous exosphere',
    summary:
      'Earth’s tidally locked natural satellite at ~384,400 km average distance—a prime proving ground for deep-space landings.',
    highlights: [
      'Trans-Lunar Injection (TLI) from LEO takes ~3.15 km/s; lunar orbit insertion ~0.85 km/s; landing ~1.72 km/s.',
      'Low gravity (0.165 g) and zero atmosphere mean powered descent only (no parachutes or aerobraking).',
      'South Pole–Aitken basin craters hold water ice valuable for in-situ propellant.',
    ],
    notableMissions: ['Apollo 11–17', 'Chandrayaan-3', 'LRO', 'Artemis'],
  },
  mars: {
    id: 'mars',
    name: 'Mars',
    kind: 'planet',
    color: '#F97316',
    massKg: 6.417e23,
    radiusKm: 3389.5,
    gravityMs2: 3.71,
    orbitalPeriodDays: 687.0,
    distanceFromSunAu: 1.524,
    dayLengthHours: 24.62,
    meanTempC: -65,
    moonsCount: 2,
    atmosphere: '95.3% CO₂, 2.6% N₂, 1.9% Ar (~0.006 bar)',
    summary:
      'The Red Planet—featuring Olympus Mons, Valles Marineris, a 24 h 37 m solar day (sol), and two small moons (Phobos & Deimos).',
    highlights: [
      'Earth–Mars launch windows repeat every ~780 days (26 months) when Mars leads Earth by ~44°.',
      'Thin atmosphere is thick enough to require a heat shield and enable aerobraking, yet too thin for parachutes alone on heavy landers.',
      'Two-way radio light-time delay ranges from ~6 minutes to ~44 minutes.',
    ],
    notableMissions: ['Curiosity', 'Perseverance & Ingenuity', 'Mangalyaan (MOM)', 'Mars Reconnaissance Orbiter'],
  },
  jupiter: {
    id: 'jupiter',
    name: 'Jupiter',
    kind: 'planet',
    color: '#FB923C',
    massKg: 1.898e27,
    radiusKm: 69911,
    gravityMs2: 24.79,
    orbitalPeriodDays: 4333,
    distanceFromSunAu: 5.203,
    dayLengthHours: 9.93,
    meanTempC: -110,
    moonsCount: 95,
    atmosphere: '90% H₂, 10% He with ammonia cloud bands',
    summary:
      'The largest planet in the Solar System—a gas giant with an intense radiation belt and a workhorse for outer-system gravity assists.',
    highlights: [
      'Fastest rotation of any planet (under 10 hours), flattening it visibly at the poles.',
      'Its four Galilean moons (Io, Europa, Ganymede, Callisto) are worlds of their own; Europa hides a global subsurface ocean.',
      'Spacecraft past Jupiter rely on RTGs or ultra-large low-intensity solar arrays (like Juno and Europa Clipper).',
    ],
    notableMissions: ['Voyager 1 & 2', 'Galileo', 'Juno', 'Europa Clipper', 'JUICE'],
  },
  europa: {
    id: 'europa',
    name: 'Europa',
    kind: 'moon',
    color: '#BAE6FD',
    massKg: 4.8e22,
    radiusKm: 1560.8,
    gravityMs2: 1.315,
    orbitalPeriodDays: 3.55,
    distanceFromSunAu: 5.203,
    dayLengthHours: 85.2,
    meanTempC: -171,
    moonsCount: 0,
    atmosphere: 'Tenuous molecular oxygen exosphere',
    summary:
      'Icy Galilean moon of Jupiter concealing a salty global ocean twice the volume of Earth’s oceans beneath a fractured ice shell.',
    highlights: [
      'Tidal flexing from Jupiter keeps its subsurface ocean liquid.',
      'Extreme radiation environment requires heavily shielded avionics vaults.',
    ],
    notableMissions: ['Galileo', 'Europa Clipper'],
  },
  saturn: {
    id: 'saturn',
    name: 'Saturn',
    kind: 'planet',
    color: '#FDE047',
    massKg: 5.683e26,
    radiusKm: 58232,
    gravityMs2: 10.44,
    orbitalPeriodDays: 10759,
    distanceFromSunAu: 9.537,
    dayLengthHours: 10.7,
    meanTempC: -140,
    moonsCount: 146,
    atmosphere: '96% H₂, 3% He',
    summary:
      'Ringed gas giant less dense than liquid water, orbited by haze-wrapped Titan and geyser-spewing Enceladus.',
    highlights: [
      'Ring system spans ~282,000 km across yet averages only ~10–30 meters thick.',
      'Features a persistent hexagonal jet stream at its north pole.',
      'Direct Hohmann transfer from Earth takes ~6.05 years; gravity assists cut propellant dramatically.',
    ],
    notableMissions: ['Pioneer 11', 'Voyager 1 & 2', 'Cassini–Huygens', 'Dragonfly (to Titan)'],
    hasRings: true,
  },
  titan: {
    id: 'titan',
    name: 'Titan',
    kind: 'moon',
    color: '#F59E0B',
    massKg: 1.345e23,
    radiusKm: 2574.7,
    gravityMs2: 1.352,
    orbitalPeriodDays: 15.95,
    distanceFromSunAu: 9.537,
    dayLengthHours: 382.7,
    meanTempC: -179,
    moonsCount: 0,
    atmosphere: '94% N₂, 5% CH₄ (1.45 bar — denser than Earth)',
    summary:
      'Saturn’s largest moon and the only world besides Earth with liquid seas and rain on its surface (made of methane and ethane).',
    highlights: [
      'Dense nitrogen atmosphere + low gravity make rotorcraft flight (like NASA’s Dragonfly) remarkably efficient.',
      'Huygens landed on Titan in January 2005—the farthest touchdown in history.',
    ],
    notableMissions: ['Cassini–Huygens', 'Dragonfly'],
  },
  uranus: {
    id: 'uranus',
    name: 'Uranus',
    kind: 'planet',
    color: '#67E8F9',
    massKg: 8.681e25,
    radiusKm: 25362,
    gravityMs2: 8.87,
    orbitalPeriodDays: 30687,
    distanceFromSunAu: 19.19,
    dayLengthHours: 17.24,
    meanTempC: -195,
    moonsCount: 28,
    atmosphere: '83% H₂, 15% He, 2.3% CH₄ (methane cyan tint)',
    summary:
      'An ice giant tipped 97.8° onto its side, rolling around the Sun with extreme 42-year polar seasons.',
    highlights: [
      'A direct Hohmann transfer from Earth takes ~16 years; Jupiter gravity assists reduce trip time to ~11–13 years.',
      'Has 13 faint rings and 28 moons named after Shakespeare and Pope characters.',
    ],
    notableMissions: ['Voyager 2'],
    hasRings: true,
  },
  neptune: {
    id: 'neptune',
    name: 'Neptune',
    kind: 'planet',
    color: '#60A5FA',
    massKg: 1.024e26,
    radiusKm: 24622,
    gravityMs2: 11.15,
    orbitalPeriodDays: 60190,
    distanceFromSunAu: 30.07,
    dayLengthHours: 16.11,
    meanTempC: -200,
    moonsCount: 16,
    atmosphere: '80% H₂, 19% He, 1.5% CH₄',
    summary:
      'The outermost major planet—a deep-blue ice giant driven by supersonic winds exceeding 2,000 km/h and orbited by retrograde Triton.',
    highlights: [
      'First planet discovered through mathematical prediction of orbital perturbations (1846).',
      'Sunlight at 30 AU is 900× dimmer than at Earth.',
      'Direct Hohmann flight time from Earth is ~30.6 years.',
    ],
    notableMissions: ['Voyager 2'],
  },
  pluto: {
    id: 'pluto',
    name: 'Pluto',
    kind: 'dwarf',
    color: '#D6D3D1',
    massKg: 1.303e22,
    radiusKm: 1188.3,
    gravityMs2: 0.62,
    orbitalPeriodDays: 90560,
    distanceFromSunAu: 39.48,
    dayLengthHours: 153.3,
    meanTempC: -229,
    moonsCount: 5,
    atmosphere: 'Thin seasonal N₂, CH₄, CO haze',
    summary:
      'Iconic Kuiper Belt dwarf planet with nitrogen-ice plains (Sputnik Planitia) and a binary-like dance with its large moon Charon.',
    highlights: [
      'Highly eccentric orbit (29.7 to 49.3 AU) tilted 17° to the ecliptic.',
      'New Horizons flew past in 2015 after a fast 9.5-year direct + Jupiter assist trajectory.',
    ],
    notableMissions: ['New Horizons'],
  },
};

export const MAJOR_PLANETS = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const;

export interface RocketEnginePreset {
  name: string;
  propellant: string;
  ispVac: number;
  ispSL: number;
  thrustKn: number;
  useCase: string;
}

export const ROCKET_ENGINES: RocketEnginePreset[] = [
  { name: 'Merlin 1D', propellant: 'RP-1 / LOX (Kerolox)', ispVac: 311, ispSL: 282, thrustKn: 845, useCase: 'Reusable first-stage booster' },
  { name: 'Raptor 3', propellant: 'CH₄ / LOX (Methalox)', ispVac: 380, ispSL: 350, thrustKn: 2745, useCase: 'Heavy lift & Mars ISRU vehicles' },
  { name: 'RS-25 (SSME)', propellant: 'LH₂ / LOX (Hydrolox)', ispVac: 452, ispSL: 366, thrustKn: 2279, useCase: 'High-efficiency core stage' },
  { name: 'RL-10C', propellant: 'LH₂ / LOX (Hydrolox)', ispVac: 453, ispSL: 0, thrustKn: 106, useCase: 'Deep-space upper stage & TLI/TMI' },
  { name: 'AJ10 / Hypergolic', propellant: 'MMH / NTO', ispVac: 319, ispSL: 0, thrustKn: 44, useCase: 'Storable orbital maneuvering & landers' },
  { name: 'Hall / Ion Thruster', propellant: 'Xenon / Krypton', ispVac: 3000, ispSL: 0, thrustKn: 0.0005, useCase: 'Ultra-high-efficiency deep-space cruise' },
  { name: 'NERVA (Nuclear Thermal)', propellant: 'LH₂ (Fission heated)', ispVac: 850, ispSL: 0, thrustKn: 330, useCase: 'Fast crewed Mars transit' },
];

export function resolveBody(input: string): CelestialBody {
  const key = String(input || '').trim().toLowerCase().replace(/^the\s+/, '');
  const aliases: Record<string, string> = {
    luna: 'moon',
    sol: 'sun',
    terra: 'earth',
    sol3: 'earth',
    redplanet: 'mars',
  };
  const resolved = aliases[key] || key;
  const body = CELESTIAL_BODIES[resolved];
  if (!body) {
    throw new Error(
      `Unknown celestial body "${input}". Try Sun, Mercury, Venus, Earth, Moon, Mars, Jupiter, Europa, Saturn, Titan, Uranus, Neptune, or Pluto.`
    );
  }
  return body;
}
