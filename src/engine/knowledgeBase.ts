import type { QuizQuestion } from '../types';

export interface KnowledgeEntry {
  id: string;
  title: string;
  category: 'space' | 'engineering' | 'science' | 'coding';
  keywords: string[];
  detailed: string;
  simpleAnalogy: string;
  voiceSummary: string;
  tutorQuestion: string;
  tutorHint: string;
  codeSample?: { lang: string; code: string; pitfall: string };
  quizzes: QuizQuestion[];
}

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'orbits',
    title: 'How Orbits Work',
    category: 'space',
    keywords: ['orbit', 'orbits', 'orbital', 'gravity', 'fall', 'falling', 'iss', 'satellite', 'newton cannon', 'microgravity', 'weightless'],
    detailed:
      '**How Orbits Work**\n' +
      'An orbit is a continuous balance between **gravity** pulling a spacecraft toward a planet and **sideways (tangential) velocity** carrying it forward.\n\n' +
      '- Imagine firing a cannonball horizontally from a tall mountain above the atmosphere. Too slow, and it hits the ground. At just the right speed—about **7.67 km/s** at 400 km above Earth—the Earth’s surface curves downward at the exact same rate the cannonball falls.\n' +
      '- Astronauts on the ISS aren’t free from gravity (Earth’s pull there is still ~89% of surface gravity); they feel weightless because both they and the station are **free-falling together** around Earth.\n' +
      '- **Counterintuitive orbital rule:** Burning prograde (speeding up) raises the opposite side of your orbit, which ends up making your *average* orbital speed slower at the higher altitude.',
    simpleAnalogy:
      'Think of swinging a ball on a string, or throwing a stone so fast that as it falls, the curved Earth drops away underneath it at the exact same pace. It keeps falling, yet keeps missing the ground—that endless graceful miss is an orbit.',
    voiceSummary:
      'An orbit is simply falling around a planet so fast sideways that you keep missing it. At 400 kilometers above Earth, you need about 7.7 kilometers per second of sideways speed so the Earth curves away beneath you at the exact same rate gravity pulls you down.',
    tutorQuestion: 'If a satellite in circular Low Earth Orbit fires its engine forward (prograde), which side of its orbit gets higher?',
    tutorHint: 'The opposite side of the orbit (180° away, the new apoapsis) rises.',
    codeSample: {
      lang: 'python',
      code: `import math

def circular_orbit(mass_kg: float, radius_km: float, altitude_km: float):
    G = 6.6743e-11
    r = (radius_km + altitude_km) * 1000.0
    v_kms = math.sqrt(G * mass_kg / r) / 1000.0
    period_min = (2 * math.pi * math.sqrt(r**3 / (G * mass_kg))) / 60.0
    return round(v_kms, 2), round(period_min, 1)

# Earth at 400 km (ISS altitude)
print(circular_orbit(5.972e24, 6371, 400))  # (7.67 km/s, 92.6 min)`,
      pitfall: 'Always add the planet’s radius to the altitude before computing orbital radius r, and convert km to meters before multiplying by G.',
    },
    quizzes: [
      {
        q: 'Why do astronauts float inside the International Space Station?',
        options: [
          'There is zero gravity at 400 km altitude',
          'Both the astronauts and the station are in continuous free-fall around Earth',
          'Earth’s magnetic field cancels out gravity in space',
          'The station spins to create anti-gravity',
        ],
        answer: 1,
        why: 'Gravity at ISS altitude is still ~89% as strong as on Earth; weightlessness comes from continuous free-fall.',
      },
      {
        q: 'Roughly how fast must a spacecraft move horizontally to stay in Low Earth Orbit (~400 km)?',
        options: ['1.2 km/s', '3.1 km/s', '7.7 km/s', '29.8 km/s'],
        answer: 2,
        why: 'Circular orbital velocity at 400 km above Earth is ~7.67 km/s (about 27,600 km/h).',
      },
    ],
  },
  {
    id: 'kepler',
    title: 'Kepler’s Laws & Vis-Viva Equation',
    category: 'space',
    keywords: ['kepler', 'vis-viva', 'vis viva', 'ellipse', 'elliptical', 'periapsis', 'apoapsis', 'semi-major', 'orbital period'],
    detailed:
      '**Kepler’s Three Laws of Planetary Motion**\n' +
      '- **1st Law (Ellipses):** Planets move in ellipses with the Sun at one focus. The closest point is **periapsis** (perihelion); the farthest is **apoapsis** (aphelion).\n' +
      '- **2nd Law (Equal Areas):** A line from the Sun to a planet sweeps equal areas in equal times—meaning spacecraft move **fastest at periapsis** and **slowest at apoapsis**.\n' +
      '- **3rd Law (Harmonies):** The square of the orbital period is proportional to the cube of the semi-major axis: `T² = (4π² / μ) · a³`.\n\n' +
      '**The Vis-Viva Equation** gives orbital speed at any radius `r`:\n' +
      '`v = √(μ · (2/r − 1/a))` where `μ = G·M` and `a` is the semi-major axis.',
    simpleAnalogy:
      'Think of a skater pulling in their arms to spin faster: when a spacecraft dives close to a planet (periapsis), gravity whips it to maximum speed; when it climbs far out (apoapsis), it slows down like a ball near the peak of a throw.',
    voiceSummary:
      'Kepler’s laws explain how orbits behave: every orbit is an ellipse, spacecraft travel fastest when closest to the central body at periapsis and slowest at apoapsis, and larger orbits take dramatically longer to complete because period squared scales with distance cubed.',
    tutorQuestion: 'At which point in an elliptical orbit is a spacecraft moving fastest—periapsis or apoapsis?',
    tutorHint: 'Periapsis, where it is closest to the central body and gravitational potential energy has converted into kinetic energy.',
    quizzes: [
      {
        q: 'According to Kepler’s Second Law, where does a spacecraft move fastest in an elliptical orbit?',
        options: ['At apoapsis (farthest point)', 'At periapsis (closest point)', 'Halfway between them', 'Speed is constant everywhere'],
        answer: 1,
        why: 'Conservation of angular momentum speeds up a spacecraft as it approaches periapsis.',
      },
    ],
  },
  {
    id: 'hohmann_concept',
    title: 'Hohmann Transfers & Launch Windows',
    category: 'space',
    keywords: ['hohmann', 'launch window', 'phase angle', 'synodic', 'transfer orbit', 'bi-elliptic', 'interplanetary'],
    detailed:
      '**Hohmann Transfers & Launch Windows**\n' +
      'A **Hohmann transfer** is the most fuel-efficient two-burn elliptical path connecting two circular coplanar orbits:\n' +
      '- **Burn 1 (Departure / Injection):** Fired prograde to raise your apoapsis up to the target planet’s orbit (or retrograde to drop periapsis inward).\n' +
      '- **Coast Phase:** Half an ellipse around the Sun (`180°` sweep). Flight time is half the transfer ellipse’s orbital period.\n' +
      '- **Burn 2 (Capture / Circularization):** Matches velocity with the destination planet on arrival.\n\n' +
      '**Why Launch Windows Matter:** You can’t launch on any day—you must depart when the destination planet sits at the exact **phase angle** ahead of (or behind) you so both arrive at the rendezvous point simultaneously. For Earth → Mars, that alignment repeats every **~780 days (26 months)** when Mars leads Earth by **~44°**.',
    simpleAnalogy:
      'Passing a football to a sprinting teammate: you don’t throw to where Mars is today—you throw to where Mars will be 8.5 months from now.',
    voiceSummary:
      'A Hohmann transfer uses two engine burns to swing along a half-ellipse from one planet’s orbit to another. Because planets keep moving, you must launch during a specific window—every 26 months for Mars—aiming ahead to where the target planet will arrive.',
    tutorQuestion: 'Why can’t we launch a low-energy Mars mission on any random day of the year?',
    tutorHint: 'Because Earth and Mars orbit at different speeds, so the required ~44° phase alignment only occurs once every ~26 months.',
    quizzes: [
      {
        q: 'Roughly how often does an Earth-to-Mars Hohmann launch window open?',
        options: ['Every 6 months', 'Every 12 months', 'Every 26 months (~780 days)', 'Every 10 years'],
        answer: 2,
        why: 'The Earth–Mars synodic period is ~780 days, about 26 months.',
      },
      {
        q: 'How many main orbital burns make up a classic Hohmann transfer?',
        options: ['1 burn', '2 burns (departure and arrival)', '4 burns', 'Continuous thrust only'],
        answer: 1,
        why: 'A Hohmann transfer uses one burn to enter the transfer ellipse and a second to circularize at the destination.',
      },
    ],
  },
  {
    id: 'mars_lander',
    title: 'Modular Mars Lander Design',
    category: 'engineering',
    keywords: ['mars lander', 'lander', 'design a lander', 'vehicle builder', 'modular', 'mass budget', 'edl', 'heat shield', 'parachute', 'spacecraft design'],
    detailed:
      '**Modular Mars Lander Blueprint (Cosmos Space Touch Reference)**\n' +
      'Mars has just enough atmosphere (~0.6% of Earth’s) to require a heat shield, yet too little to land heavy payloads with parachutes alone. Here is a practical **3-module architecture** for a **1,500 kg surface payload**:\n\n' +
      '1. **Cruise & Transfer Stage (~4,200 kg wet)**\n' +
      '- Engine: High-Isp hydrolox or hypergolic (`Isp ~320–450 s`) for Trans-Mars Injection & mid-course corrections.\n' +
      '- Power: Deployable solar arrays (~1.8 kW at 1.52 AU) + star trackers & reaction wheels.\n' +
      '- Jettisoned 10 minutes before atmospheric entry.\n\n' +
      '2. **Aeroshell & EDL Module (~1,100 kg)**\n' +
      '- Heat shield: Phenolic-Impregnated Carbon Ablator (PICA) absorbing ~98% of entry kinetic energy (5.5 km/s → 450 m/s).\n' +
      '- Supersonic disk-gap-band parachute deploying near Mach 1.8 (~11 km altitude).\n\n' +
      '3. **Powered Descent & Surface Lander (~2,900 kg wet / 1,500 kg dry payload)**\n' +
      '- Propulsion: Throttleable **Methalox (CH₄/LOX, Isp ~360 s)** or **Hypergolic (MMH/NTO, Isp ~315 s)** cluster with `TWR ≥ 2.0` (Mars gravity = 3.71 m/s²).\n' +
      '- Descent Δv budget: **~950 m/s** (terminal deceleration + hover/hazard avoidance + 15% margin).\n' +
      '- Mass budget: ~1,500 kg payload & structure + ~1,050 kg propellant + ~350 kg avionics, legs, radar & thermal.\n\n' +
      '**Tip for Cosmos Space Touch:** Keep your center of mass low and symmetrical, set throttleable landing engines, and test powered descent from ~2 km altitude.',
    simpleAnalogy:
      'Think of a Mars lander like a Russian nesting doll: a highway cruiser carries you there, a heat-proof shell brakes you like a giant air brake, and a hovering rocket crane gently sets the precious payload down.',
    voiceSummary:
      'A modular Mars lander splits into three parts: a cruise stage for the interplanetary trip, an aeroshell with a heat shield and supersonic parachute to shed 98 percent of entry speed, and a throttleable rocket descent stage with about 950 meters per second of delta-v to touch down safely.',
    tutorQuestion: 'Why do heavy Mars landers need BOTH a heat shield/parachute AND rocket engines to land?',
    tutorHint: 'Mars’s thin atmosphere heats and slows the craft from orbital speed, but isn’t dense enough for a parachute alone to slow a heavy lander to a safe touchdown speed.',
    quizzes: [
      {
        q: 'Why can’t a heavy Mars lander rely on parachutes alone for touchdown?',
        options: [
          'Mars has stronger gravity than Earth',
          'Mars’s atmosphere is less than 1% as dense as Earth’s',
          'Parachutes melt in Martian cold',
          'Mars has no atmosphere at all',
        ],
        answer: 1,
        why: 'At ~0.006 bar, Martian air is too thin to decelerate heavy vehicles below safe landing speed without retro-propulsion.',
      },
    ],
  },
  {
    id: 'rocket_eq',
    title: 'Tsiolkovsky Rocket Equation & Staging',
    category: 'engineering',
    keywords: ['rocket equation', 'tsiolkovsky', 'delta-v', 'delta v', 'isp', 'specific impulse', 'staging', 'stage', 'propellant', 'fuel', 'engines'],
    detailed:
      '**The Tsiolkovsky Rocket Equation**\n' +
      '`Δv = Isp × g₀ × ln(m_wet / m_dry)`\n\n' +
      '- **Isp (Specific Impulse, seconds):** Fuel efficiency of your engine. Higher Isp = faster exhaust = more Δv per kg of propellant.\n' +
      '  - Kerolox (Merlin): ~311 s vac\n' +
      '  - Methalox (Raptor): ~380 s vac\n' +
      '  - Hydrolox (RS-25 / RL-10): ~452 s vac\n' +
      '  - Hall / Ion Thruster: ~1,500–3,500 s (tiny thrust, huge efficiency)\n' +
      '- **Why Staging Exists:** Because of the natural logarithm `ln(m_wet / m_dry)`, carrying empty tanks penalizes you exponentially. Dropping spent stages resets `m_dry` and lets rockets reach Earth orbit (~9.4 km/s Δv) cleanly.',
    simpleAnalogy:
      'Imagine hiking up a mountain carrying water: every liter of water you add also makes your backpack heavier, so you need even more water just to carry the extra water. Staging is like dropping each empty jug as soon as you drink it.',
    voiceSummary:
      'The rocket equation says delta-v equals specific impulse times gravity times the natural log of wet mass divided by dry mass. Because fuel itself has weight, rockets drop empty stages along the way so they stop hauling dead tank mass.',
    tutorQuestion: 'If you double a rocket engine’s specific impulse (Isp) while keeping masses identical, what happens to its delta-v?',
    tutorHint: 'Delta-v doubles linearly, whereas doubling propellant only increases delta-v logarithmically.',
    quizzes: [
      {
        q: 'In the rocket equation Δv = Isp · g₀ · ln(m_wet / m_dry), why do orbital rockets drop empty stages?',
        options: [
          'To increase air drag',
          'To shed dead dry mass so the remaining propellant accelerates a lighter vehicle',
          'To reduce specific impulse',
          'Because rocket engines cannot run longer than 30 seconds',
        ],
        answer: 1,
        why: 'Dropping empty tanks drastically improves the remaining wet-to-dry mass ratio.',
      },
    ],
  },
  {
    id: 'oberth_gravity_assist',
    title: 'Oberth Effect & Gravity Assists',
    category: 'space',
    keywords: ['oberth', 'gravity assist', 'slingshot', 'flyby', 'swingby', 'voyager'],
    detailed:
      '**The Oberth Effect & Gravity Assists**\n' +
      '- **Oberth Effect:** A rocket engine adds the same velocity `Δv` anywhere, but because kinetic energy scales with `v²`, burning when you are already moving **fastest (at periapsis, deep in a gravity well)** yields far more orbital energy per kilogram of propellant.\n' +
      '- **Gravity Assist (Slingshot):** Flying behind a moving planet lets the planet’s gravity bend your trajectory and transfer a tiny fraction of its enormous orbital momentum to your spacecraft—gaining **free heliocentric Δv** without burning fuel. Voyager 2 used Jupiter, Saturn, and Uranus to reach Neptune.',
    simpleAnalogy:
      'A gravity assist is like bouncing a tennis ball off the front of an oncoming train: relative to the train it bounces at the same speed, but to someone on the ground it shoots away much faster.',
    voiceSummary:
      'The Oberth effect means your rocket fuel gives more orbital energy when you burn at your fastest point close to a planet. A gravity assist steals a tiny sliver of a moving planet’s momentum as you whip past behind it, giving free speed toward outer worlds.',
    tutorQuestion: 'To gain heliocentric speed from a gravity assist, should you pass ahead of or behind the planet in its orbit?',
    tutorHint: 'Pass behind the planet so its gravity pulls you forward in the direction of its orbital motion.',
    quizzes: [
      {
        q: 'When is a prograde escape burn most energy-efficient due to the Oberth effect?',
        options: [
          'At apoapsis where speed is lowest',
          'At periapsis where speed is highest',
          'In deep interstellar space',
          'Location makes no difference',
        ],
        answer: 1,
        why: 'Kinetic energy grows with v², so adding Δv at peak speed near periapsis gives the largest energy gain.',
      },
    ],
  },
  {
    id: 'lagrange',
    title: 'Lagrange Points (L1–L5)',
    category: 'space',
    keywords: ['lagrange', 'l1', 'l2', 'l3', 'l4', 'l5', 'jwst', 'james webb', 'halo orbit', 'trojan'],
    detailed:
      '**Lagrange Points (L1 to L5)**\n' +
      'Five equilibrium positions in a two-body system (like Sun–Earth) where gravitational pulls and orbital centrifugal force balance so a spacecraft orbits in lockstep with the planet:\n' +
      '- **L1 (~1.5M km sunward):** Uninterrupted view of the Sun (home to SOHO & Aditya-L1).\n' +
      '- **L2 (~1.5M km anti-sunward):** Cold, dark sky shielded from Sun/Earth heat (home to **James Webb Space Telescope**, Gaia, Euclid).\n' +
      '- **L3:** Opposite side of the Sun.\n' +
      '- **L4 & L5 (60° ahead and behind):** Naturally stable equilibrium wells that trap Trojan asteroids.',
    simpleAnalogy:
      'Lagrange points are cosmic parking spots where the pull of the Sun and Earth balance out so a telescope can cruise alongside Earth using barely any fuel.',
    voiceSummary:
      'Lagrange points are five gravitational balance spots between two orbiting bodies like the Sun and Earth. L1 gives a nonstop view of the Sun, L2 hosts the James Webb Space Telescope in Earth’s thermal shadow, and L4 and L5 are naturally stable pockets 60 degrees ahead and behind.',
    tutorQuestion: 'Which Sun–Earth Lagrange point hosts the James Webb Space Telescope?',
    tutorHint: 'Sun–Earth L2, about 1.5 million km beyond Earth away from the Sun.',
    quizzes: [
      {
        q: 'Where is the James Webb Space Telescope stationed?',
        options: ['Low Earth Orbit', 'Sun–Earth L1', 'Sun–Earth L2', 'Orbiting the Moon'],
        answer: 2,
        why: 'JWST orbits Sun–Earth L2 (~1.5 million km out) so its sunshield blocks Sun, Earth, and Moon heat simultaneously.',
      },
    ],
  },
  {
    id: 'black_holes',
    title: 'Black Holes & Relativity',
    category: 'space',
    keywords: ['black hole', 'black holes', 'event horizon', 'schwarzschild', 'singularity', 'relativity', 'einstein', 'time dilation', 'hawking', 'wormhole', 'spacetime'],
    detailed:
      '**Black Holes & Spacetime**\n' +
      'A black hole forms when mass is compressed within its **Schwarzschild radius** (`r_s = 2GM / c²`), creating an **event horizon** where escape velocity equals the speed of light (`c = 299,792 km/s`).\n' +
      '- **Scale:** The Sun’s Schwarzschild radius is just **~2.95 km**; Earth’s is **~8.9 mm** (size of a marble).\n' +
      '- **Time Dilation:** Near a strong gravity well, clocks tick measurably slower relative to distant observers—the same relativistic physics GPS satellites correct every day.\n' +
      '- **Orbiting a Black Hole:** Far outside the horizon, gravity behaves just like any star of the same mass—if the Sun became a black hole today, Earth’s orbit wouldn’t change (though it would get very dark and cold!).',
    simpleAnalogy:
      'Imagine a river flowing faster and faster toward a waterfall. The event horizon is the exact line where the water flows faster than the fastest fish can swim—once past it, nothing can swim back upstream.',
    voiceSummary:
      'A black hole is a region where mass is packed so tightly that escape speed exceeds the speed of light at the event horizon. Far away, its gravity acts just like a normal star of the same mass, but close in, spacetime bends sharply and time slows down.',
    tutorQuestion: 'If the Sun magically collapsed into a 1-solar-mass black hole right now, would Earth get sucked in?',
    tutorHint: 'No! Earth would stay in the exact same 1 AU orbit because total mass and distance haven’t changed.',
    quizzes: [
      {
        q: 'What would happen to Earth’s orbit if the Sun were instantly replaced by a black hole of the exact same mass?',
        options: [
          'Earth would immediately be sucked in',
          'Earth would fly off into interstellar space',
          'Earth would continue orbiting along the same path',
          'Earth would collide with Mars',
        ],
        answer: 2,
        why: 'Gravitational pull outside a spherical mass depends only on mass and distance, not radius.',
      },
    ],
  },
  {
    id: 'missions_history',
    title: 'Iconic Space Missions (Apollo, Voyager, Chandrayaan, Artemis)',
    category: 'space',
    keywords: ['apollo', 'voyager', 'chandrayaan', 'mangalyaan', 'isro', 'nasa', 'spacex', 'starship', 'falcon', 'artemis', 'jwst', 'hubble', 'perseverance'],
    detailed:
      '**Landmark Spaceflight Missions**\n' +
      '- **Apollo 11 (1969):** First crewed lunar landing using Saturn V (3 stages, ~3,000 tonnes liftoff mass) and Lunar Orbit Rendezvous.\n' +
      '- **Voyager 1 & 2 (1977):** Completed the Grand Tour of the outer planets via gravity assists; both now cruise in interstellar space past 130+ AU.\n' +
      '- **Mangalyaan / MOM (2013) & Chandrayaan-3 (2023):** ISRO achieved Mars orbit on its first attempt using efficient multi-burn Earth phasing, and landed Vikram & Pragyan near the lunar south pole.\n' +
      '- **Perseverance & Ingenuity (2021):** Demonstrated precision terrain-relative Mars landing and the first powered aerodynamic flight on another planet.\n' +
      '- **Artemis & Starship:** Developing sustainable lunar surface presence and fully reusable methalox super-heavy lift for Moon and Mars.',
    simpleAnalogy:
      'Every iconic mission unlocked a new skill: Apollo mastered crewed lunar landings, Voyager mastered slingshot navigation, Chandrayaan-3 proved ultra-efficient precision landings, and modern reusable rockets are turning spaceflight into routine transport.',
    voiceSummary:
      'From Apollo 11’s first lunar landing and Voyager’s gravity-assist Grand Tour, to ISRO’s Chandrayaan-3 south-pole landing and Perseverance’s Martian helicopter, each mission pushed orbital engineering a leap further.',
    tutorQuestion: 'How did Voyager 2 visit Jupiter, Saturn, Uranus, and Neptune without carrying massive extra fuel?',
    tutorHint: 'It rode a rare 175-year planetary alignment using sequential gravity assists.',
    quizzes: [
      {
        q: 'Which mission achieved the first soft landing near the Moon’s south polar region in 2023?',
        options: ['Apollo 17', 'Chandrayaan-3', 'Voyager 2', 'Cassini'],
        answer: 1,
        why: 'ISRO’s Chandrayaan-3 Vikram lander touched down safely near the lunar south pole in August 2023.',
      },
    ],
  },
  {
    id: 'physics_basics',
    title: 'Newton’s Laws, Energy & Light',
    category: 'science',
    keywords: ['newton', 'force', 'momentum', 'energy', 'speed of light', 'thermodynamics', 'quantum', 'entropy', 'magnetism', 'electricity', 'atom'],
    detailed:
      '**Core Physics Foundations**\n' +
      '- **Newton’s 1st Law (Inertia):** Objects keep constant velocity unless acted on by a net force—why spacecraft coast effortlessly in vacuum.\n' +
      '- **Newton’s 2nd Law (`F = m·a`):** Acceleration equals net force divided by mass.\n' +
      '- **Newton’s 3rd Law (Action–Reaction):** Rockets push exhaust mass backward so exhaust pushes the rocket forward—no air needed!\n' +
      '- **Speed of Light (`c`):** `299,792.458 km/s`—the universal speed limit for information and radio telemetry (`1 light-year ≈ 9.46 trillion km`).\n' +
      '- **Energy Conservation:** Energy transforms between kinetic (`½mv²`), gravitational potential (`-GMm/r`), thermal, and radiant forms without vanishing.',
    simpleAnalogy:
      'Push off a skateboard while throwing a heavy backpack backward—you roll forward because of Newton’s 3rd Law, which is the exact same physics driving every rocket engine in the vacuum of space.',
    voiceSummary:
      'Rockets work in vacuum thanks to Newton’s third law: throwing exhaust backward pushes the spacecraft forward. Meanwhile, inertia keeps it coasting indefinitely, and the speed of light sets the delay for radio messages across space.',
    tutorQuestion: 'Why do rocket engines actually work BETTER in the vacuum of space than in Earth’s atmosphere?',
    tutorHint: 'Without atmospheric back-pressure pushing against the nozzle, exhaust expands faster and produces higher thrust and Isp.',
    quizzes: [
      {
        q: 'Why can a rocket accelerate in the vacuum of space with no air to push against?',
        options: [
          'It pushes against solar wind',
          'By Newton’s 3rd Law, expelling exhaust mass backward pushes the rocket forward',
          'It pulls on distant planets magnetically',
          'Rockets only fire inside atmospheres',
        ],
        answer: 1,
        why: 'Conservation of momentum / Newton’s 3rd Law acts between the rocket and its own exhaust gas.',
      },
    ],
  },
  {
    id: 'algorithms_coding',
    title: 'Clean Code & Software Architecture',
    category: 'coding',
    keywords: ['code', 'program', 'algorithm', 'python', 'javascript', 'typescript', 'react', 'html', 'css', 'c++', 'arduino', 'sql', 'function', 'sort', 'api', 'debug'],
    detailed:
      '**Software Engineering Principles**\n' +
      '- **Decompose cleanly:** Separate pure data/math logic from UI state so functions are deterministic and easy to test.\n' +
      '- **Know complexity:** Prefer `O(n)` hash maps/sets over nested `O(n²)` loops when matching large datasets.\n' +
      '- **Handle edge cases early:** Guard division by zero, empty inputs, `NaN`, and invalid types with explicit errors.\n' +
      '- **Tell me what you want to build** (e.g., *"Write a Python orbital simulator"*, *"TypeScript debounce hook"*, *"Arduino sensor reader"*, or attach a code file) and I’ll generate runnable code or review yours offline.',
    simpleAnalogy:
      'Good code is like modular spacecraft stages: each module has one crisp job, clean interfaces, and zero tangled wires so you can upgrade or debug any stage safely.',
    voiceSummary:
      'Clean code separates pure logic from the interface, checks edge cases early, and keeps functions focused on one clear job. Tell me the language and task, or attach a source file, and I will write or review it offline.',
    tutorQuestion: 'Why is replacing a nested loop with a hash map lookup often a major performance win?',
    tutorHint: 'It drops lookup time from O(n²) to O(n), which makes a huge difference as data grows.',
    codeSample: {
      lang: 'typescript',
      code: `export function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return null;
}`,
      pitfall: 'Check `seen.has(need)` before `seen.set(nums[i], i)` so an element is never paired with itself.',
    },
    quizzes: [
      {
        q: 'What is the average time complexity of looking up a key in a Hash Map / JavaScript Map?',
        options: ['O(1) constant time', 'O(log n)', 'O(n)', 'O(n²)'],
        answer: 0,
        why: 'Hash tables compute a bucket index directly from the key, yielding O(1) average lookup.',
      },
    ],
  },
];
