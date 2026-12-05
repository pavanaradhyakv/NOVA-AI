export interface WorldEntry {
  id: string;
  title: string;
  domain: string;
  keywords: string[];
  detailed: string;
  simple: string;
  voice: string;
  followUps: string[];
}

export interface CountryFact {
  name: string;
  capital: string;
  continent: string;
  currency: string;
  fact: string;
}

export interface ElementFact {
  symbol: string;
  name: string;
  number: number;
  mass: number;
  group: string;
  note: string;
}

export const WORLD_COUNTRIES: CountryFact[] = [
  { name: 'India', capital: 'New Delhi', continent: 'Asia', currency: 'Indian Rupee (INR)', fact: 'World’s most populous democracy and home to ISRO, which landed Chandrayaan-3 near the lunar south pole.' },
  { name: 'United States', capital: 'Washington, D.C.', continent: 'North America', currency: 'US Dollar (USD)', fact: 'Home to NASA, Silicon Valley, and the Apollo lunar program.' },
  { name: 'United Kingdom', capital: 'London', continent: 'Europe', currency: 'Pound Sterling (GBP)', fact: 'Birthplace of the Industrial Revolution and Greenwich Mean Time (UTC).' },
  { name: 'Japan', capital: 'Tokyo', continent: 'Asia', currency: 'Japanese Yen (JPY)', fact: 'Pioneered high-speed Shinkansen rail and JAXA’s Hayabusa asteroid sample-return missions.' },
  { name: 'France', capital: 'Paris', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Headquarters of the European Space Agency (ESA) and the Louvre.' },
  { name: 'Germany', capital: 'Berlin', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Europe’s largest economy and a global hub for precision engineering and optics.' },
  { name: 'China', capital: 'Beijing', continent: 'Asia', currency: 'Renminbi / Yuan (CNY)', fact: 'Operates the Tiangong space station and returned samples from the far side of the Moon (Chang’e-6).' },
  { name: 'Brazil', capital: 'Brasília', continent: 'South America', currency: 'Brazilian Real (BRL)', fact: 'Contains roughly 60% of the Amazon rainforest, Earth’s richest biodiversity hotspot.' },
  { name: 'Canada', capital: 'Ottawa', continent: 'North America', currency: 'Canadian Dollar (CAD)', fact: 'Has the longest coastline in the world and built the Canadarm robotics for Space Shuttle and ISS.' },
  { name: 'Australia', capital: 'Canberra', continent: 'Oceania', currency: 'Australian Dollar (AUD)', fact: 'Hosts critical NASA Deep Space Network antennas in Canberra that talk to Voyager and Mars rovers.' },
  { name: 'Italy', capital: 'Rome', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Built over half of the pressurized habitable volume of the International Space Station.' },
  { name: 'Spain', capital: 'Madrid', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Hosts the Madrid Deep Space Communications Complex and rich architectural heritage.' },
  { name: 'South Korea', capital: 'Seoul', continent: 'Asia', currency: 'South Korean Won (KRW)', fact: 'Global leader in semiconductors, robotics, and KARI’s Danuri lunar orbiter.' },
  { name: 'Russia', capital: 'Moscow', continent: 'Europe / Asia', currency: 'Russian Ruble (RUB)', fact: 'Largest country by land area; launched Sputnik 1 (1957) and Yuri Gagarin (1961).' },
  { name: 'Egypt', capital: 'Cairo', continent: 'Africa', currency: 'Egyptian Pound (EGP)', fact: 'Home to the Nile River and the Great Pyramid of Giza, built over 4,500 years ago.' },
  { name: 'Singapore', capital: 'Singapore', continent: 'Asia', currency: 'Singapore Dollar (SGD)', fact: 'City-state maritime hub known for green urban design and global trade.' },
  { name: 'UAE', capital: 'Abu Dhabi', continent: 'Asia', currency: 'UAE Dirham (AED)', fact: 'Launched the Hope Mars Orbiter—the Arab world’s first interplanetary mission.' },
  { name: 'Switzerland', capital: 'Bern', continent: 'Europe', currency: 'Swiss Franc (CHF)', fact: 'Hosts CERN and the Large Hadron Collider near Geneva.' },
  { name: 'South Africa', capital: 'Pretoria / Cape Town / Bloemfontein', continent: 'Africa', currency: 'South African Rand (ZAR)', fact: 'Co-hosts the Square Kilometre Array (SKA) radio telescope.' },
  { name: 'Mexico', capital: 'Mexico City', continent: 'North America', currency: 'Mexican Peso (MXN)', fact: 'Site of the Chicxulub crater in Yucatán, linked to the dinosaur-ending asteroid impact.' },
  { name: 'Argentina', capital: 'Buenos Aires', continent: 'South America', currency: 'Argentine Peso (ARS)', fact: 'Stretches from subtropical jungles to Patagonia and hosts major southern-hemisphere observatories.' },
  { name: 'Netherlands', capital: 'Amsterdam', continent: 'Europe', currency: 'Euro (EUR)', fact: 'World leader in extreme ultraviolet lithography (ASML) and water engineering.' },
  { name: 'Sweden', capital: 'Stockholm', continent: 'Europe', currency: 'Swedish Krona (SEK)', fact: 'Home of the Nobel Prizes and Esrange Space Center in the Arctic Circle.' },
  { name: 'Norway', capital: 'Oslo', continent: 'Europe', currency: 'Norwegian Krone (NOK)', fact: 'Hosts Svalbard Satellite Station, a vital polar-orbit ground link.' },
  { name: 'New Zealand', capital: 'Wellington', continent: 'Oceania', currency: 'New Zealand Dollar (NZD)', fact: 'Active orbital launch hub via Rocket Lab’s Mahia Peninsula pad.' },
  { name: 'Indonesia', capital: 'Jakarta', continent: 'Asia', currency: 'Indonesian Rupiah (IDR)', fact: 'World’s largest archipelago nation spanning more than 17,000 islands.' },
  { name: 'Turkey', capital: 'Ankara', continent: 'Asia / Europe', currency: 'Turkish Lira (TRY)', fact: 'Bridges Europe and Asia across the Bosphorus Strait.' },
  { name: 'Saudi Arabia', capital: 'Riyadh', continent: 'Asia', currency: 'Saudi Riyal (SAR)', fact: 'Largest nation on the Arabian Peninsula.' },
  { name: 'Israel', capital: 'Jerusalem', continent: 'Asia', currency: 'Israeli New Shekel (ILS)', fact: 'Major hub for cybersecurity, optics, and small-satellite tech.' },
  { name: 'Kenya', capital: 'Nairobi', continent: 'Africa', currency: 'Kenyan Shilling (KES)', fact: 'Straddles the Equator and hosts the historic Luigi Broglio Space Centre.' },
  { name: 'Nigeria', capital: 'Abuja', continent: 'Africa', currency: 'Nigerian Naira (NGN)', fact: 'Africa’s most populous nation with a rapidly growing tech ecosystem.' },
  { name: 'Thailand', capital: 'Bangkok', continent: 'Asia', currency: 'Thai Baht (THB)', fact: 'Southeast Asian cultural hub famous for cuisine, temples, and islands.' },
  { name: 'Vietnam', capital: 'Hanoi', continent: 'Asia', currency: 'Vietnamese Dong (VND)', fact: 'Fast-growing manufacturing and software engineering hub in Southeast Asia.' },
  { name: 'Greece', capital: 'Athens', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Cradle of classical geometry, astronomy (Eratosthenes, Hipparchus), and democracy.' },
  { name: 'Portugal', capital: 'Lisbon', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Pioneered ocean navigation and modern Atlantic renewable energy.' },
  { name: 'Ireland', capital: 'Dublin', continent: 'Europe', currency: 'Euro (EUR)', fact: 'Major European software, life sciences, and literature center.' },
  { name: 'Poland', capital: 'Warsaw', continent: 'Europe', currency: 'Polish Złoty (PLN)', fact: 'Birthplace of Nicolaus Copernicus and Marie Skłodowska-Curie.' },
];

export const PERIODIC_ELEMENTS: ElementFact[] = [
  { symbol: 'H', name: 'Hydrogen', number: 1, mass: 1.008, group: 'Nonmetal', note: 'Lightest and most abundant element in the universe (~75% of normal matter); powers stars and liquid-hydrogen rocket stages.' },
  { symbol: 'He', name: 'Helium', number: 2, mass: 4.0026, group: 'Noble gas', note: 'Second most abundant element; used to pressurize cryogenic rocket tanks and cool superconducting magnets.' },
  { symbol: 'Li', name: 'Lithium', number: 3, mass: 6.94, group: 'Alkali metal', note: 'Lightest metal; core chemistry of rechargeable lithium-ion batteries in spacecraft and smartphones.' },
  { symbol: 'C', name: 'Carbon', number: 6, mass: 12.011, group: 'Nonmetal', note: 'Backbone of all known organic life and ultra-strong carbon-fiber aerospace composites.' },
  { symbol: 'N', name: 'Nitrogen', number: 7, mass: 14.007, group: 'Nonmetal', note: 'Makes up 78% of Earth’s air and 94% of Titan’s dense atmosphere.' },
  { symbol: 'O', name: 'Oxygen', number: 8, mass: 15.999, group: 'Nonmetal', note: '21% of Earth’s atmosphere; essential for respiration and as liquid oxygen (LOX) rocket oxidizer.' },
  { symbol: 'Na', name: 'Sodium', number: 11, mass: 22.99, group: 'Alkali metal', note: 'Reactive metal essential for nerve impulses and table salt (NaCl).' },
  { symbol: 'Al', name: 'Aluminum', number: 13, mass: 26.982, group: 'Post-transition metal', note: 'Lightweight, corrosion-resistant structural metal widely used in aircraft and rocket hulls.' },
  { symbol: 'Si', name: 'Silicon', number: 14, mass: 28.085, group: 'Metalloid', note: 'Foundation of modern microchips, solar panels, and silicate rocks across rocky planets.' },
  { symbol: 'Ti', name: 'Titanium', number: 22, mass: 47.867, group: 'Transition metal', note: 'High strength-to-weight heat-resistant metal prized for aerospace fasteners, grid fins, and engines.' },
  { symbol: 'Fe', name: 'Iron', number: 26, mass: 55.845, group: 'Transition metal', note: 'Forms Earth’s magnetic core, Mars’s rusty red dust (iron oxide), and hemoglobin in blood.' },
  { symbol: 'Cu', name: 'Copper', number: 29, mass: 63.546, group: 'Transition metal', note: 'Exceptional electrical and thermal conductor used in wiring and regeneratively cooled rocket nozzles.' },
  { symbol: 'Ag', name: 'Silver', number: 47, mass: 107.87, group: 'Transition metal', note: 'Highest electrical and thermal conductivity of any element.' },
  { symbol: 'Xe', name: 'Xenon', number: 54, mass: 131.29, group: 'Noble gas', note: 'Heavy inert gas ionized inside Hall-effect and electrostatic ion thrusters for deep-space probes.' },
  { symbol: 'W', name: 'Tungsten', number: 74, mass: 183.84, group: 'Transition metal', note: 'Highest melting point of all pure metals (3,422 °C).' },
  { symbol: 'Au', name: 'Gold', number: 79, mass: 196.97, group: 'Transition metal', note: 'Forged in neutron-star collisions; used to coat JWST’s mirrors because it reflects infrared light with 98% efficiency.' },
  { symbol: 'U', name: 'Uranium', number: 92, mass: 238.03, group: 'Actinide', note: 'Dense radioactive element powering nuclear fission reactors and nuclear-thermal propulsion concepts.' },
  { symbol: 'Pu', name: 'Plutonium', number: 94, mass: 244, group: 'Actinide', note: 'Plutonium-238 decay heat powers RTGs on Voyager, Curiosity, Perseverance, and New Horizons.' },
];

export const WORLD_ENCYCLOPEDIA: WorldEntry[] = [
  {
    id: 'ai_llm',
    title: 'Artificial Intelligence & Large Language Models',
    domain: 'AI & Computing',
    keywords: ['artificial intelligence', 'machine learning', 'deep learning', 'neural network', 'llm', 'transformer', 'chatgpt', 'gemini', 'ai work', 'how does ai'],
    detailed:
      '**How Modern AI & Neural Networks Work**\n' +
      '- **Machine Learning:** Instead of hand-coding rigid rules, a model learns statistical patterns from examples by adjusting millions or billions of numeric weights to minimize prediction error.\n' +
      '- **Transformers & Attention:** Modern language models break text into sub-word tokens and use *self-attention* to weigh how every word relates to every other word in context—then predict the most coherent next token step by step.\n' +
      '- **On-Device vs Cloud AI:** Cloud models run on massive data-center GPUs, while **Nova** combines deterministic physics engines, symbolic math, structured encyclopedic reasoning, and local file/speech engines so you get instant zero-latency intelligence **100% offline** with complete privacy.',
    simple: 'Think of an AI neural network like a giant web of tiny dimmer switches. Training adjusts millions of switches until patterns—like language, images, or orbital physics—light up the right answer.',
    voice: 'Modern AI learns patterns by tuning millions of numeric weights inside neural networks. Transformer models use attention to connect words in context. Here in Nova, everything runs right on your device offline with zero API keys.',
    followUps: ['Explain quantum computing', 'Write a Python script', 'How does the internet work?'],
  },
  {
    id: 'internet_web',
    title: 'How the Internet, Wi-Fi & DNS Work',
    domain: 'Technology',
    keywords: ['internet', 'wifi', 'wi-fi', 'http', 'https', 'dns', 'tcp', 'ip address', 'router', '5g', 'bluetooth', 'website', 'server'],
    detailed:
      '**How the Internet & Wireless Networks Work**\n' +
      '1. **DNS (Phonebook):** When you type a domain name, DNS translates it into a numeric IP address.\n' +
      '2. **Packets (TCP/IP):** Your data is sliced into tiny numbered packets that hop across fiber-optic cables, undersea lines, and routers, then reassemble in order at the destination.\n' +
      '3. **HTTPS / TLS Encryption:** Before sensitive bytes leave your device, public-key cryptography negotiates a private session key so nobody eavesdropping on Wi-Fi can read them.\n' +
      '4. **Wi-Fi vs 5G vs Bluetooth:** All use radio waves—Bluetooth for short low-power links (~10 m), Wi-Fi for high-speed local hubs (2.4/5/6 GHz), and 5G for wide-area cellular towers.',
    simple: 'The internet works like a super-fast postal service: your message is split into numbered postcards, stamped with an IP address, sent over radio and fiber, and taped back together seamlessly on arrival.',
    voice: 'The internet breaks your data into tiny numbered packets, looks up the destination address with DNS, encrypts it with HTTPS, and routes it over Wi-Fi and fiber cables in milliseconds.',
    followUps: ['How does encryption work?', 'Explain GPS satellites', 'Write a TypeScript retry helper'],
  },
  {
    id: 'cybersecurity',
    title: 'Encryption & Cybersecurity Fundamentals',
    domain: 'Technology',
    keywords: ['encryption', 'cybersecurity', 'password', 'cryptography', 'hashing', 'public key', 'ssl', 'tls', 'hack', 'security'],
    detailed:
      '**Encryption & Digital Security**\n' +
      '- **Symmetric Encryption (AES-256):** Both sides share one secret key—blazing fast for bulk data.\n' +
      '- **Asymmetric / Public-Key (RSA / Elliptic Curve):** A public key locks data, and only the matching private key unlocks it—enabling secure handshakes over untrusted networks.\n' +
      '- **Hashing (SHA-256 / Argon2):** One-way mathematical fingerprints used to verify file integrity and store passwords safely without ever saving plaintext.\n' +
      '- **Practical habit:** Use unique long passphrases via a password manager and enable hardware/app two-factor authentication.',
    simple: 'Public-key encryption is like handing out open padlocks anyone can snap shut—only you hold the private key that opens them.',
    voice: 'Encryption scrambles data so only someone with the right mathematical key can read it. Public-key crypto lets strangers agree on a secret safely, while hashing creates one-way fingerprints to protect passwords.',
    followUps: ['How does the internet work?', 'Explain blockchain', 'Quiz me'],
  },
  {
    id: 'quantum',
    title: 'Quantum Mechanics & Quantum Computing',
    domain: 'Physics & Computing',
    keywords: ['quantum', 'qubit', 'superposition', 'entanglement', 'schrodinger', 'uncertainty', 'wave-particle', 'quantum computer'],
    detailed:
      '**Quantum Mechanics & Qubits**\n' +
      '- **Wave–Particle Duality:** Electrons and photons behave like probability waves until measured, then show up at discrete particle-like positions.\n' +
      '- **Superposition:** While a classical bit is strictly `0` or `1`, a **qubit** exists in a complex linear combination of both states until observed.\n' +
      '- **Entanglement:** Two quantum particles share a linked state so measuring one instantaneously correlates with the other, regardless of distance (though it cannot transmit faster-than-light messages).\n' +
      '- **Quantum Computing:** Uses interference so wrong answers cancel out and right answers amplify—promising breakthroughs in molecular chemistry, materials, and optimization.',
    simple: 'A classical bit is a coin lying flat as heads or tails; a qubit is a spinning coin exploring combinations of both until you catch it.',
    voice: 'At atomic scales, particles behave like probability waves. Quantum computers harness superposition and entanglement inside qubits so wrong answers cancel out and the right answer stands out.',
    followUps: ['Explain black holes and relativity', 'Tell me about dark matter', 'Explain how AI works'],
  },
  {
    id: 'dna_biology',
    title: 'DNA, Genetics & Evolution',
    domain: 'Biology',
    keywords: ['dna', 'rna', 'gene', 'genetics', 'crispr', 'evolution', 'darwin', 'natural selection', 'chromosome', 'protein', 'cell'],
    detailed:
      '**DNA, Cells & Evolution**\n' +
      '- **DNA Structure:** A double helix built from four chemical bases—**A**denine pairs with **T**hymine, **C**ytosine pairs with **G**uanine. Three-letter codons instruct ribosomes which amino acids to string into proteins.\n' +
      '- **Central Dogma:** `DNA → (transcription) → mRNA → (translation) → Protein`.\n' +
      '- **CRISPR-Cas9:** A bacterial defense enzyme adapted into molecular scissors that can edit specific DNA sequences.\n' +
      '- **Evolution by Natural Selection:** Small random genetic variations arise every generation; traits that improve survival and reproduction become more common over time.',
    simple: 'DNA is a four-letter recipe book stored inside nearly every cell; RNA copies one recipe at a time and hands it to the cell’s kitchen (ribosomes) to bake the exact protein your body needs.',
    voice: 'DNA is a twisted ladder written in four chemical letters: A, T, C, and G. Cells copy segments into RNA to build every protein in your body, and tiny variations over generations drive evolution.',
    followUps: ['How does photosynthesis work?', 'How does the human brain work?', 'Quiz me'],
  },
  {
    id: 'photosynthesis',
    title: 'Photosynthesis & Cellular Respiration',
    domain: 'Biology',
    keywords: ['photosynthesis', 'chlorophyll', 'plant', 'plants', 'respiration', 'oxygen cycle', 'glucose', 'atp'],
    detailed:
      '**Photosynthesis**\n' +
      '`6 CO₂ + 6 H₂O + Sunlight → C₆H₁₂O₆ (glucose) + 6 O₂`\n\n' +
      '- **Light-Dependent Reactions (Thylakoids):** Chlorophyll absorbs red and blue photons (reflecting green), splitting water molecules to release **oxygen** and charge energy carriers (`ATP` & `NADPH`).\n' +
      '- **Calvin Cycle (Stroma):** Uses that stored energy to fix atmospheric carbon dioxide into sugar.\n' +
      '- **Why Spaceflight Cares:** Closed-loop bioregenerative life support (algae photobioreactors & hydroponics) uses photosynthesis to recycle astronauts’ CO₂ back into breathable O₂ and food.',
    simple: 'Plants are living solar panels that catch sunlight, drink water, breathe in carbon dioxide, build sugar for fuel, and gift oxygen back to the air.',
    voice: 'Photosynthesis is how plants turn sunlight, water, and carbon dioxide into glucose sugar and breathable oxygen—the exact biological cycle future Mars habitats want to use for life support.',
    followUps: ['Explain DNA and genetics', 'Explain climate change', 'Tell me about Mars'],
  },
  {
    id: 'human_brain',
    title: 'Human Brain, Memory & Sleep',
    domain: 'Biology & Neuroscience',
    keywords: ['brain', 'neuron', 'memory', 'sleep', 'dream', 'neuroscience', 'focus', 'dopamine', 'immune system', 'heart'],
    detailed:
      '**How the Brain, Memory & Sleep Work**\n' +
      '- **86 Billion Neurons:** Connected by ~100 trillion synapses firing electrochemical signals while consuming ~20% of your body’s energy.\n' +
      '- **Memory Consolidation:** The **hippocampus** holds fresh experiences during the day; during deep slow-wave and REM **sleep**, the brain replays and transfers them into long-term neocortical storage while flushing metabolic waste.\n' +
      '- **Why Sleep Boosts Learning:** Sleeping 7–9 hours after studying dramatically strengthens recall and creative problem-solving compared to pulling an all-nighter.',
    simple: 'Your brain is like a busy desk all day; sleep is the night crew that files important notes into permanent cabinets and clears out clutter so you wake up sharp.',
    voice: 'Your brain packs 86 billion neurons firing across trillions of connections. During sleep, it replays what you learned, locks memories into long-term storage, and clears metabolic waste.',
    followUps: ['Give me a focused study plan', 'How do habits work?', 'Quiz me'],
  },
  {
    id: 'big_bang_cosmology',
    title: 'The Big Bang, Dark Matter & Galaxies',
    domain: 'Astrophysics',
    keywords: ['big bang', 'universe', 'cosmos', 'galaxy', 'milky way', 'andromeda', 'dark matter', 'dark energy', 'cmb', 'expansion', 'age of universe'],
    detailed:
      '**Cosmology: Origin & Makeup of the Universe**\n' +
      '- **Age:** **13.8 billion years**, expanding from an extraordinarily hot, dense early state—not an explosion *in* space, but an expansion *of* space itself.\n' +
      '- **Cosmic Microwave Background (CMB):** Faint thermal afterglow from 380,000 years after the Big Bang when atoms first formed and light traveled freely.\n' +
      '- **Cosmic Inventory:**\n' +
      '  - **~68% Dark Energy:** Accelerating cosmic expansion.\n' +
      '  - **~27% Dark Matter:** Invisible gravitational scaffolding holding galaxies like the Milky Way together.\n' +
      '  - **~5% Ordinary Matter:** Every star, planet, nebula, and atom we can see.\n' +
      '- **Our Home Galaxy:** The **Milky Way** spans ~105,000 light-years with 100–400 billion stars and will merge with **Andromeda** in ~4.5 billion years.',
    simple: 'Picture dots painted on an inflating balloon: as the balloon stretches, every dot moves away from every other dot—that’s how galaxies recede as space itself expands.',
    voice: 'The universe began 13.8 billion years ago in a hot, dense state and has been expanding ever since. Surprisingly, all the stars and planets we see make up only 5 percent of it—the rest is dark matter and dark energy.',
    followUps: ['Explain black holes', 'Tell me about exoplanets', 'How are stars born?'],
  },
  {
    id: 'stars_exoplanets',
    title: 'Stars, Supernovae & Exoplanets',
    domain: 'Astrophysics',
    keywords: ['star', 'stars', 'supernova', 'neutron star', 'pulsar', 'white dwarf', 'exoplanet', 'habitable zone', 'goldilocks', 'fusion', 'nebula'],
    detailed:
      '**Life Cycle of Stars & Exoplanets**\n' +
      '- **Star Birth:** Dense clouds of hydrogen and dust collapse under gravity until core temperatures ignite nuclear **fusion** (`H → He`).\n' +
      '- **Sun-like Stars:** Shine for ~10 billion years, swell into **Red Giants**, shed planetary nebulae, and leave behind Earth-sized **White Dwarfs**.\n' +
      '- **Massive Stars (>8 solar masses):** Fuse elements up to iron, then collapse in a **Supernova**—forging heavy elements like gold and leaving a **Neutron Star** or **Black Hole**.\n' +
      '- **Exoplanets:** Over 5,700 worlds confirmed around other stars (via transit dips and radial-velocity wobbles), including rocky worlds in the **Habitable ("Goldilocks") Zone** where liquid water could exist.',
    simple: 'Every calcium atom in your bones and iron atom in your blood was forged inside an ancient star that exploded billions of years before Earth existed.',
    voice: 'Stars shine by fusing hydrogen into helium in their cores. Sun-like stars eventually fade into white dwarfs, while massive stars detonate as supernovae, seeding space with heavy elements that build new planets and life.',
    followUps: ['Explain black holes', 'Tell me about the Sun', 'Explain the Big Bang'],
  },
  {
    id: 'gps_satellites',
    title: 'How Satellites & GPS Work',
    domain: 'Aerospace & Technology',
    keywords: ['gps', 'navic', 'galileo', 'satellites', 'starlink', 'geostationary', 'weather satellite', 'telemetry', 'comms'],
    detailed:
      '**How GPS & Orbital Constellations Work**\n' +
      '- **Trilateration:** GPS satellites orbit at **~20,200 km** (MEO, 12-hour period) broadcasting ultra-precise atomic clock timestamps. By measuring nanosecond signal arrival delays from **at least 4 satellites**, your phone solves for `(x, y, z)` position and clock offset.\n' +
      '- **Einstein Inside Your Phone:** Without correcting for both Special Relativity (orbital speed slows satellite clocks by ~7 µs/day) and General Relativity (weaker gravity speeds them up by ~45 µs/day), GPS positions would drift by **~11 km every single day**!\n' +
      '- **Orbit Regimes:** LEO (300–1,200 km: ISS, Starlink, Earth imaging), MEO (20,200 km: GPS/Galileo), GEO (35,786 km: stationary TV & weather satellites).',
    simple: 'GPS satellites are flying atomic lighthouses: your phone listens to four of them, times how many billionths of a second each radio ping took, and pinpoints your exact spot on Earth.',
    voice: 'GPS satellites carry atomic clocks 20,200 kilometers above Earth. Your phone measures tiny nanosecond delays from at least four satellites to triangulate your position—and even applies Einstein’s relativity so accuracy never drifts.',
    followUps: ['Orbit around Earth at 20200 km', 'Orbit around Earth at 35786 km', 'How do orbits work?'],
  },
  {
    id: 'climate_energy',
    title: 'Climate Change & Renewable Energy',
    domain: 'Earth & Energy',
    keywords: ['climate change', 'global warming', 'greenhouse', 'solar panel', 'renewable', 'wind energy', 'nuclear fusion', 'carbon footprint', 'battery'],
    detailed:
      '**Climate Science & Clean Energy**\n' +
      '- **Greenhouse Effect:** Gases like CO₂ and CH₄ let visible sunlight pass to Earth’s surface but absorb outgoing infrared heat—keeping Earth habitable (+15 °C instead of -18 °C), while excess human emissions trap extra heat.\n' +
      '- **Clean Power Pillars:**\n' +
      '  - **Solar PV:** Photons knock electrons loose in silicon junctions—now the cheapest new electricity in history.\n' +
      '  - **Wind & Hydro:** Convert kinetic air/water flow via turbines.\n' +
      '  - **Grid Storage & Nuclear:** Lithium-iron-phosphate batteries, pumped hydro, and zero-carbon nuclear provide steady 24/7 baseload power.',
    simple: 'Greenhouse gases act like a blanket around Earth: a light blanket keeps us cozy, but piling on extra blankets traps too much heat and shifts weather patterns.',
    voice: 'Earth’s atmosphere traps heat like a thermal blanket. Burning fossil fuels thickens that blanket, while solar panels, wind turbines, grid batteries, and nuclear power generate clean energy without adding carbon.',
    followUps: ['Compare Earth and Venus', 'How does photosynthesis work?', 'Quiz me'],
  },
  {
    id: 'world_history',
    title: 'Milestones of Human History & Science',
    domain: 'History',
    keywords: ['history', 'civilization', 'renaissance', 'industrial revolution', 'world war', 'space race', 'scientific revolution', 'invention', 'ancient'],
    detailed:
      '**Key Turning Points in Human History**\n' +
      '- **Agricultural Revolution (~10,000 BCE):** Farming enabled permanent cities, writing, astronomy, and mathematics in Mesopotamia, Egypt, the Indus Valley, and China.\n' +
      '- **Printing Press & Scientific Revolution (1440–1700):** Gutenberg’s press democratized knowledge while Copernicus, Galileo, Kepler, and Newton unified earthly and celestial physics.\n' +
      '- **Industrial Revolution (1760–1840):** Steam engines, steel, railways, and electricity transformed global productivity.\n' +
      '- **Information & Space Age (1947–Present):** Transistors, computers, the Apollo Moon landings, the internet, and AI connected humanity at planetary scale.',
    simple: 'Human progress accelerated every time we upgraded how we store and share ideas—from writing, to printing, to electricity, to the internet and spaceflight.',
    voice: 'Human history leaps forward whenever energy and information tools transform—from agriculture and writing, to the printing press and Newton’s laws, to steam power, microchips, and space exploration.',
    followUps: ['Tell me about Apollo and Chandrayaan', 'Tell me about India', 'Explain how the internet work?'],
  },
  {
    id: 'productivity_habits',
    title: 'Productivity, Focus & Learning Effectively',
    domain: 'Productivity & Life',
    keywords: ['study', 'productivity', 'procrastination', 'focus', 'habit', 'habits', 'time management', 'pomodoro', 'learn faster', 'motivation', 'advice', 'stress', 'meditation'],
    detailed:
      '**Science-Backed Focus, Habits & Study System**\n' +
      '- **Active Recall > Re-reading:** Close the book and explain the concept aloud or take a quick quiz—effortful retrieval strengthens memory pathways 2–3× faster than highlighting.\n' +
      '- **2-Minute Start Rule:** Beat procrastination by shrinking the first step to 2 minutes (*"just open the file and write 3 lines"*). Momentum follows action.\n' +
      '- **Spaced Repetition:** Review tricky concepts after 1 day, 3 days, 7 days, and 21 days.\n' +
      '- **Stress Reset (Physiological Sigh):** Two quick inhales through the nose followed by one long, slow exhale through the mouth immediately calms your heart rate.',
    simple: 'Don’t wait for motivation to start—shrink the first step to two tiny minutes, work in 25-minute distraction-free sprints, and test yourself instead of passively re-reading.',
    voice: 'To learn faster and beat procrastination, shrink your first step to two minutes, work in focused 25-minute blocks, and test yourself out loud with active recall instead of just re-reading notes.',
    followUps: ['Make a study plan for orbital mechanics', 'How does sleep affect memory?', 'Quiz me'],
  },
  {
    id: 'health_fitness',
    title: 'Everyday Health, Nutrition & Exercise Basics',
    domain: 'Wellness',
    keywords: ['health', 'exercise', 'workout', 'fitness', 'nutrition', 'diet', 'protein', 'water', 'hydration', 'walk', 'running'],
    detailed:
      '**Foundational Everyday Wellness Principles**\n' +
      '- **Movement Mix:** Aim for ~150 min/week of moderate cardio (brisk walking, cycling) plus 2–3 strength sessions targeting major muscle groups.\n' +
      '- **Balanced Plate:** Pair whole-food protein, colorful fiber-rich vegetables/fruits, complex carbs, and healthy fats while limiting ultra-processed sugars.\n' +
      '- **Hydration & Recovery:** Drink water steadily through the day and protect 7–9 hours of consistent sleep.\n' +
      '_Note: For personal medical symptoms or prescriptions, always consult a licensed healthcare clinician._',
    simple: 'Consistent daily walking, lifting something challenging twice a week, eating mostly whole foods, drinking water, and sleeping 7–8 hours account for 90% of everyday fitness.',
    voice: 'Everyday health rests on four simple pillars: regular walking plus twice-weekly strength training, mostly whole-food meals with good protein and fiber, steady hydration, and 7 to 8 hours of sleep.',
    followUps: ['How does the human brain work?', 'Build a daily routine', 'Tell me a fun space fact'],
  },
  {
    id: 'jokes_fun',
    title: 'Space & Science Humor',
    domain: 'Fun',
    keywords: ['joke', 'funny', 'laugh', 'riddle', 'fun fact', 'bored', 'entertain', 'surprise me'],
    detailed:
      '**Cosmic Wit & Fun Fact**\n' +
      '- **Joke:** Why did the astronaut break up with his girlfriend? He needed a little more **space**—and besides, their relationship had zero **atmosphere**!\n' +
      '- **Mind-Blowing Real Fact:** A single day on **Venus** (243 Earth days to spin once) is actually **longer than a Venusian year** (225 Earth days to orbit the Sun)—and the Sun rises in the *west* there!',
    simple: 'Here’s a quick one: How do you organize a space party? You **planet**!',
    voice: 'Here is a space joke for you: How do you organize a party in outer space? You planet! And here is a wild real fact: a single day on Venus is longer than an entire Venusian year.',
    followUps: ['Tell me about Venus', 'Give me a quiz', 'Tell me about black holes'],
  },
];

export function lookupCountry(query: string): CountryFact | null {
  const l = query.toLowerCase();
  for (const c of WORLD_COUNTRIES) {
    const cname = c.name.toLowerCase();
    const capName = c.capital.toLowerCase();
    if (
      new RegExp(`\\b${cname}\\b`, 'i').test(l) ||
      (capName.length > 3 && new RegExp(`\\b${capName.split('/')[0].trim()}\\b`, 'i').test(l))
    ) {
      return c;
    }
  }
  return null;
}

export function lookupElement(query: string): ElementFact | null {
  const l = query.toLowerCase();
  for (const el of PERIODIC_ELEMENTS) {
    if (new RegExp(`\\b${el.name.toLowerCase()}\\b`, 'i').test(l)) {
      return el;
    }
    if (/\b(element|atomic|periodic|symbol|chemistry)\b/.test(l)) {
      if (new RegExp(`\\b${el.symbol}\\b`).test(query)) return el;
    }
  }
  return null;
}
