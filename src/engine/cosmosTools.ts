import {
  AU_METERS,
  C_LIGHT,
  CELESTIAL_BODIES,
  G0,
  G_CONST,
  MAJOR_PLANETS,
  MU_SUN,
  resolveBody,
} from './cosmosData';
import type { CosmosToolDef, HohmannResult } from '../types';

const round = (n: number, digits = 2): number => Number(n.toFixed(digits));

/**
 * Safe recursive-descent math expression evaluator (zero eval / new Function).
 * Supports + - * / % ^, parentheses, unary +/-, scientific notation, constants (pi, e),
 * and functions (sqrt, sin, cos, tan, abs, log, ln, exp, floor, ceil, round).
 */
export function evaluateMathExpression(raw: string): number {
  const input = String(raw || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/,/g, '')
    .trim();

  if (!input) throw new Error('Enter a math expression, e.g. (42 * 18) + sqrt(144).');
  if (input.length > 200) throw new Error('Expression is too long.');

  type Tok =
    | { type: 'num'; val: number }
    | { type: 'id'; val: string }
    | { type: 'op'; val: string };

  const tokens: Tok[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let s = '';
      while (i < input.length && /[0-9.]/.test(input[i])) s += input[i++];
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        s += input[i++];
        if (i < input.length && (input[i] === '+' || input[i] === '-')) s += input[i++];
        while (i < input.length && /[0-9]/.test(input[i])) s += input[i++];
      }
      const val = Number(s);
      if (!Number.isFinite(val)) throw new Error(`Invalid number "${s}"`);
      tokens.push({ type: 'num', val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) id += input[i++];
      tokens.push({ type: 'id', val: id.toLowerCase() });
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported symbol "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.val === '*' || peek()!.val === '/' || peek()!.val === '%')) {
      const op = consume().val;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.val === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');
    if (tok.type === 'num') {
      consume();
      return tok.val;
    }
    if (tok.type === 'id') {
      consume();
      if (tok.val === 'pi') return Math.PI;
      if (tok.val === 'e') return Math.E;
      if (tok.val === 'c') return C_LIGHT;
      if (tok.val === 'g' || tok.val === 'g0') return G0;
      if (peek()?.type === 'op' && peek()!.val === '(') {
        consume();
        const arg = parseExpr();
        if (peek()?.type !== 'op' || peek()!.val !== ')') {
          throw new Error(`Missing closing parenthesis for ${tok.val}()`);
        }
        consume();
        switch (tok.val) {
          case 'sqrt':
            return Math.sqrt(arg);
          case 'abs':
            return Math.abs(arg);
          case 'sin':
            return Math.sin(arg);
          case 'cos':
            return Math.cos(arg);
          case 'tan':
            return Math.tan(arg);
          case 'ln':
            return Math.log(arg);
          case 'log':
          case 'log10':
            return Math.log10(arg);
          case 'exp':
            return Math.exp(arg);
          case 'floor':
            return Math.floor(arg);
          case 'ceil':
            return Math.ceil(arg);
          case 'round':
            return Math.round(arg);
          default:
            throw new Error(`Unknown function "${tok.val}"`);
        }
      }
      throw new Error(`Unknown constant or function "${tok.val}"`);
    }
    if (tok.type === 'op' && tok.val === '(') {
      consume();
      const val = parseExpr();
      if (peek()?.type !== 'op' || peek()!.val !== ')') {
        throw new Error('Missing closing parenthesis');
      }
      consume();
      return val;
    }
    throw new Error(`Unexpected token "${String(tok.val)}"`);
  };

  const result = parseExpr();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing input in expression');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Result is not a finite number');
  }
  return result;
}

export function calcHohmannTransfer(fromInput: string, toInput: string): HohmannResult {
  const fromBody = resolveBody(fromInput);
  const toBody = resolveBody(toInput);

  if (fromBody.distanceFromSunAu <= 0 || toBody.distanceFromSunAu <= 0) {
    throw new Error('Use orbiting planets from Mercury to Pluto for heliocentric Hohmann transfers.');
  }
  if (fromBody.id === toBody.id) {
    throw new Error('Choose two different planets for a transfer trajectory.');
  }

  const r1 = fromBody.distanceFromSunAu * AU_METERS;
  const r2 = toBody.distanceFromSunAu * AU_METERS;
  const sum = r1 + r2;
  const aTrans = sum / 2;

  const v1Circ = Math.sqrt(MU_SUN / r1);
  const v2Circ = Math.sqrt(MU_SUN / r2);
  const vTrans1 = Math.sqrt(MU_SUN * (2 / r1 - 1 / aTrans));
  const vTrans2 = Math.sqrt(MU_SUN * (2 / r2 - 1 / aTrans));

  const dv1 = Math.abs(vTrans1 - v1Circ) / 1000;
  const dv2 = Math.abs(v2Circ - vTrans2) / 1000;
  const flightSec = Math.PI * Math.sqrt(Math.pow(aTrans, 3) / MU_SUN);
  const flightDays = Math.round(flightSec / 86400);

  // Target phase angle at launch (degrees)
  const targetAngularVelDegPerDay = 360 / toBody.orbitalPeriodDays;
  const targetTravel = targetAngularVelDegPerDay * (flightSec / 86400);
  let phaseAngle = 180 - targetTravel;
  while (phaseAngle > 180) phaseAngle -= 360;
  while (phaseAngle < -180) phaseAngle += 360;

  // Synodic period (launch window repeat interval)
  const p1 = fromBody.orbitalPeriodDays;
  const p2 = toBody.orbitalPeriodDays;
  const synodicDays = p1 !== p2 ? Math.round(Math.abs(1 / (1 / p1 - 1 / p2))) : null;

  return {
    from: fromBody.name,
    to: toBody.name,
    fromAu: fromBody.distanceFromSunAu,
    toAu: toBody.distanceFromSunAu,
    departureDvKms: round(dv1, 2),
    arrivalDvKms: round(dv2, 2),
    totalDvKms: round(dv1 + dv2, 2),
    flightDays,
    flightMonths: round(flightDays / 30.4375, 1),
    phaseAngleDeg: round(phaseAngle, 1),
    synodicDays,
    transferSemiMajorAu: round(aTrans / AU_METERS, 3),
    note: 'Heliocentric circular coplanar model; excludes planetary escape and capture gravity wells.',
  };
}

export function calcPlanetInfo(name: string) {
  const b = resolveBody(name);
  const escapeKms = round(Math.sqrt((2 * G_CONST * b.massKg) / (b.radiusKm * 1000)) / 1000, 2);
  const surfaceGravityG = round(b.gravityMs2 / G0, 3);
  return {
    body: b,
    escapeVelocityKms: escapeKms,
    surfaceGravityG,
  };
}

export function calcOrbit(bodyName: string, altitudeKm: number, apoapsisKm?: number) {
  const b = resolveBody(bodyName);
  if (!Number.isFinite(altitudeKm) || altitudeKm < 0) {
    throw new Error('Altitude must be a non-negative number in km.');
  }
  const rp = (b.radiusKm + altitudeKm) * 1000;
  const ra =
    apoapsisKm !== undefined && Number.isFinite(apoapsisKm) && apoapsisKm >= altitudeKm
      ? (b.radiusKm + apoapsisKm) * 1000
      : rp;
  const a = (rp + ra) / 2;
  const mu = G_CONST * b.massKg;
  const vPeri = Math.sqrt(mu * (2 / rp - 1 / a));
  const vApo = Math.sqrt(mu * (2 / ra - 1 / a));
  const periodMin = (2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu)) / 60;
  const escapeAtPeri = Math.sqrt((2 * mu) / rp);
  const eccentricity = (ra - rp) / (ra + rp);

  return {
    body: b.name,
    periapsisKm: round(altitudeKm, 1),
    apoapsisKm: round(ra / 1000 - b.radiusKm, 1),
    orbitalSpeedKms: round(vPeri / 1000, 2),
    apoapsisSpeedKms: round(vApo / 1000, 2),
    periodMinutes: round(periodMin, 1),
    periodHours: round(periodMin / 60, 2),
    escapeSpeedKms: round(escapeAtPeri / 1000, 2),
    eccentricity: round(eccentricity, 4),
  };
}

export function calcRocketEquation(ispS: number, wetMass: number, dryMass: number) {
  if (!(wetMass > dryMass && dryMass > 0 && ispS > 0)) {
    throw new Error('Need wet mass > dry mass > 0 and Isp > 0.');
  }
  const massRatio = wetMass / dryMass;
  const dvMs = ispS * G0 * Math.log(massRatio);
  const propFraction = ((wetMass - dryMass) / wetMass) * 100;
  return {
    ispS: round(ispS, 1),
    wetMass: round(wetMass, 2),
    dryMass: round(dryMass, 2),
    massRatio: round(massRatio, 3),
    propellantFractionPct: round(propFraction, 1),
    deltaVMs: Math.round(dvMs),
    deltaVKms: round(dvMs / 1000, 2),
  };
}

const LENGTH_UNITS: Record<string, number> = {
  m: 1,
  meter: 1,
  meters: 1,
  km: 1e3,
  kilometer: 1e3,
  kilometers: 1e3,
  cm: 0.01,
  mm: 0.001,
  mi: 1609.344,
  mile: 1609.344,
  miles: 1609.344,
  nmi: 1852,
  ft: 0.3048,
  feet: 0.3048,
  in: 0.0254,
  au: AU_METERS,
  ly: 9.4607304725808e15,
  pc: 3.085677581491367e16,
};

const MASS_UNITS: Record<string, number> = {
  kg: 1,
  g: 1e-3,
  mg: 1e-6,
  lb: 0.45359237,
  lbs: 0.45359237,
  oz: 0.028349523125,
  t: 1e3,
  ton: 1e3,
  tonne: 1e3,
  tonnes: 1e3,
};

const SPEED_UNITS: Record<string, number> = {
  'm/s': 1,
  mps: 1,
  'km/h': 1 / 3.6,
  kph: 1 / 3.6,
  mph: 0.44704,
  'km/s': 1e3,
  kps: 1e3,
  knot: 0.514444,
  knots: 0.514444,
  mach: 343,
  c: C_LIGHT,
};

export function calcUnitConvert(value: number, fromRaw: string, toRaw: string) {
  if (!Number.isFinite(value)) throw new Error('Enter a valid numeric value.');
  const from = fromRaw.trim().toLowerCase();
  const to = toRaw.trim().toLowerCase();

  const tempToC: Record<string, (v: number) => number> = {
    c: (v) => v,
    celsius: (v) => v,
    f: (v) => ((v - 32) * 5) / 9,
    fahrenheit: (v) => ((v - 32) * 5) / 9,
    k: (v) => v - 273.15,
    kelvin: (v) => v - 273.15,
  };
  const tempFromC: Record<string, (v: number) => number> = {
    c: (v) => v,
    celsius: (v) => v,
    f: (v) => (v * 9) / 5 + 32,
    fahrenheit: (v) => (v * 9) / 5 + 32,
    k: (v) => v + 273.15,
    kelvin: (v) => v + 273.15,
  };

  if (tempToC[from] && tempFromC[to]) {
    const out = round(tempFromC[to](tempToC[from](value)), 4);
    return { value, from, to, result: out, display: `${out} ${to}` };
  }

  for (const table of [LENGTH_UNITS, MASS_UNITS, SPEED_UNITS]) {
    if (table[from] && table[to]) {
      const converted = (value * table[from]) / table[to];
      const formatted =
        Math.abs(converted) >= 1e7 || (Math.abs(converted) > 0 && Math.abs(converted) < 1e-4)
          ? converted.toExponential(4)
          : String(Number(converted.toPrecision(7)));
      return { value, from, to, result: converted, display: `${formatted} ${to}` };
    }
  }

  throw new Error(
    `Cannot convert "${fromRaw}" to "${toRaw}". Supported: length (m, km, mi, ft, au, ly, pc), mass (kg, g, lb, t), speed (m/s, km/h, mph, km/s, mach, c), temperature (c, f, k).`
  );
}

export function calcWorldTime(timezoneInput?: string) {
  const now = new Date();
  const tz = timezoneInput?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let localFormatted: string;
  try {
    localFormatted = now.toLocaleString('en-GB', {
      timeZone: tz,
      dateStyle: 'full',
      timeStyle: 'long',
    });
  } catch {
    throw new Error(`Unknown IANA timezone "${tz}". Try UTC, Asia/Kolkata, America/New_York, Europe/London, or Asia/Tokyo.`);
  }

  // Julian Date & Mars Sol Date (MSD)
  const jd = now.getTime() / 86400000 + 2440587.5;
  const msd = (jd - 2405522.0028779) / 1.0274912517;
  const mtcHours = ((msd % 1) + 1) % 1 * 24;
  const mtcH = Math.floor(mtcHours);
  const mtcM = Math.floor((mtcHours - mtcH) * 60);

  return {
    timezone: tz,
    formatted: localFormatted,
    utc: now.toUTCString(),
    julianDate: round(jd, 4),
    marsSolDate: round(msd, 2),
    marsMtc: `${String(mtcH).padStart(2, '0')}:${String(mtcM).padStart(2, '0')} MTC`,
  };
}

export function calcPlanetaryWeight(earthWeightKg: number, bodyName: string) {
  if (!Number.isFinite(earthWeightKg) || earthWeightKg <= 0) {
    throw new Error('Enter a positive weight in kg.');
  }
  const b = resolveBody(bodyName);
  const weightKgEquiv = round((earthWeightKg * b.gravityMs2) / G0, 2);
  const weightNewtons = round(earthWeightKg * b.gravityMs2, 1);
  return {
    body: b.name,
    earthWeightKg,
    equivalentKg: weightKgEquiv,
    newtons: weightNewtons,
    gravityMs2: b.gravityMs2,
  };
}

export const COSMOS_TOOLS: CosmosToolDef[] = [
  {
    id: 'hohmann_transfer',
    name: 'Hohmann Transfer',
    category: 'Astrodynamics',
    description: 'Compute heliocentric transfer delta-v, flight duration, launch phase angle, and synodic window.',
    fields: [
      { key: 'from', label: 'Origin Planet', type: 'select', defaultValue: 'earth', options: [...MAJOR_PLANETS] },
      { key: 'to', label: 'Target Planet', type: 'select', defaultValue: 'mars', options: [...MAJOR_PLANETS] },
    ],
    run: (args) => {
      const r = calcHohmannTransfer(String(args.from), String(args.to));
      return {
        formatted: `**${r.from} → ${r.to} Hohmann Transfer**\n- Departure Δv: ${r.departureDvKms} km/s\n- Arrival Δv: ${r.arrivalDvKms} km/s\n- Total heliocentric Δv: ${r.totalDvKms} km/s\n- Flight time: ${r.flightDays} days (${r.flightMonths} months)\n- Launch phase angle: ${r.phaseAngleDeg}°\n${r.synodicDays ? `- Launch window repeats every: ${r.synodicDays} days\n` : ''}${r.note}`,
        metrics: [
          { label: 'Departure Δv', value: String(r.departureDvKms), unit: 'km/s' },
          { label: 'Arrival Δv', value: String(r.arrivalDvKms), unit: 'km/s' },
          { label: 'Flight Time', value: String(r.flightDays), unit: 'days' },
          { label: 'Phase Angle', value: `${r.phaseAngleDeg}°`, unit: r.synodicDays ? `window ${r.synodicDays}d` : '' },
        ],
        hohmann: r,
      };
    },
  },
  {
    id: 'orbit_calc',
    name: 'Orbit Calculator',
    category: 'Astrodynamics',
    description: 'Calculate orbital velocity, period, eccentricity, and escape speed at any periapsis/apoapsis altitude.',
    fields: [
      {
        key: 'body',
        label: 'Central Body',
        type: 'select',
        defaultValue: 'earth',
        options: Object.keys(CELESTIAL_BODIES),
      },
      { key: 'altitude_km', label: 'Periapsis Altitude (km)', type: 'number', defaultValue: '400', placeholder: '400' },
      { key: 'apoapsis_km', label: 'Apoapsis Altitude (km, optional)', type: 'number', defaultValue: '', placeholder: 'Same as periapsis' },
    ],
    run: (args) => {
      const alt = Number(args.altitude_km);
      const apoRaw = String(args.apoapsis_km ?? '').trim();
      const apo = apoRaw ? Number(apoRaw) : undefined;
      const r = calcOrbit(String(args.body), alt, apo);
      return {
        formatted: `**Orbit around ${r.body} (${r.periapsisKm} × ${r.apoapsisKm} km)**\n- Periapsis speed: ${r.orbitalSpeedKms} km/s\n- Apoapsis speed: ${r.apoapsisSpeedKms} km/s\n- Orbital period: ${r.periodMinutes} min (${r.periodHours} hr)\n- Escape velocity at periapsis: ${r.escapeSpeedKms} km/s\n- Eccentricity: ${r.eccentricity}`,
        metrics: [
          { label: 'Orbital Speed', value: String(r.orbitalSpeedKms), unit: 'km/s' },
          { label: 'Period', value: String(r.periodMinutes), unit: 'min' },
          { label: 'Escape Speed', value: String(r.escapeSpeedKms), unit: 'km/s' },
          { label: 'Eccentricity', value: String(r.eccentricity) },
        ],
      };
    },
  },
  {
    id: 'rocket_equation',
    name: 'Rocket Equation',
    category: 'Astrodynamics',
    description: 'Tsiolkovsky delta-v calculator from specific impulse (Isp), wet mass, and dry mass.',
    fields: [
      { key: 'isp_s', label: 'Specific Impulse (Isp, s)', type: 'number', defaultValue: '350', placeholder: '350' },
      { key: 'wet_mass', label: 'Wet Mass (tonnes)', type: 'number', defaultValue: '500', placeholder: '500' },
      { key: 'dry_mass', label: 'Dry Mass (tonnes)', type: 'number', defaultValue: '55', placeholder: '55' },
    ],
    run: (args) => {
      const r = calcRocketEquation(Number(args.isp_s), Number(args.wet_mass), Number(args.dry_mass));
      return {
        formatted: `**Tsiolkovsky Rocket Equation**\n- Delta-v: ${r.deltaVKms} km/s (${r.deltaVMs} m/s)\n- Mass ratio: ${r.massRatio}:1\n- Propellant mass fraction: ${r.propellantFractionPct}%\n- Inputs: Isp ${r.ispS} s, Wet ${r.wetMass} t, Dry ${r.dryMass} t`,
        metrics: [
          { label: 'Total Δv', value: String(r.deltaVKms), unit: 'km/s' },
          { label: 'Delta-v (m/s)', value: String(r.deltaVMs), unit: 'm/s' },
          { label: 'Mass Ratio', value: `${r.massRatio}:1` },
          { label: 'Propellant', value: `${r.propellantFractionPct}%` },
        ],
      };
    },
  },
  {
    id: 'planet_info',
    name: 'Planet & Moon Telemetry',
    category: 'Telemetry',
    description: 'JPL physical constants, surface gravity, escape speed, atmosphere, and missions for any solar system world.',
    fields: [
      {
        key: 'name',
        label: 'Celestial Body',
        type: 'select',
        defaultValue: 'mars',
        options: Object.keys(CELESTIAL_BODIES),
      },
    ],
    run: (args) => {
      const { body, escapeVelocityKms, surfaceGravityG } = calcPlanetInfo(String(args.name));
      return {
        formatted: `**${body.name}** (${body.kind})\n- Gravity: ${body.gravityMs2} m/s² (${surfaceGravityG} g)\n- Radius: ${body.radiusKm.toLocaleString()} km\n- Escape velocity: ${escapeVelocityKms} km/s\n- Orbital period: ${body.orbitalPeriodDays} days\n- Day length: ${body.dayLengthHours} hours\n- Mean temperature: ${body.meanTempC} °C\n- Atmosphere: ${body.atmosphere}`,
        metrics: [
          { label: 'Gravity', value: String(body.gravityMs2), unit: 'm/s²' },
          { label: 'Escape Vel', value: String(escapeVelocityKms), unit: 'km/s' },
          { label: 'Radius', value: body.radiusKm.toLocaleString(), unit: 'km' },
          { label: 'Mean Temp', value: `${body.meanTempC}`, unit: '°C' },
        ],
      };
    },
  },
  {
    id: 'calculate',
    name: 'Scientific Calculator',
    category: 'Utilities',
    description: 'Exact arithmetic & scientific expression evaluator (+, -, *, /, ^, sqrt, sin, cos, log, ln, pi, e).',
    fields: [
      {
        key: 'expression',
        label: 'Expression',
        type: 'text',
        defaultValue: 'sqrt(2 * 9.80665 * 6371000) / 1000',
        placeholder: 'e.g. (380 * 9.80665) * ln(12)',
      },
    ],
    run: (args) => {
      const expr = String(args.expression || '');
      const val = evaluateMathExpression(expr);
      const display = Math.abs(val) >= 1e9 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)
        ? val.toExponential(6)
        : String(Number(val.toPrecision(10)));
      return {
        formatted: `**Calculation**\n- Expression: \`${expr}\`\n- Result: **${display}**`,
        metrics: [{ label: 'Result', value: display }],
      };
    },
  },
  {
    id: 'unit_convert',
    name: 'Unit Converter',
    category: 'Utilities',
    description: 'Convert aerospace lengths (m, km, mi, ft, au, ly, pc), mass (kg, lb, t), speed (m/s, km/h, mph, km/s, mach, c), and temperature (c, f, k).',
    fields: [
      { key: 'value', label: 'Value', type: 'number', defaultValue: '1', placeholder: '1' },
      { key: 'from', label: 'From Unit', type: 'text', defaultValue: 'au', placeholder: 'au, km, km/s, c, lb...' },
      { key: 'to', label: 'To Unit', type: 'text', defaultValue: 'km', placeholder: 'km, mi, mph, f, kg...' },
    ],
    run: (args) => {
      const r = calcUnitConvert(Number(args.value), String(args.from), String(args.to));
      return {
        formatted: `**Unit Conversion**\n- ${r.value} ${r.from} = **${r.display}**`,
        metrics: [
          { label: 'Input', value: String(r.value), unit: r.from },
          { label: 'Converted', value: r.display.replace(` ${r.to}`, ''), unit: r.to },
        ],
      };
    },
  },
  {
    id: 'world_time',
    name: 'World & Mission Clock',
    category: 'Telemetry',
    description: 'Local world timezone clock alongside Astronomical Julian Date (JD) and Mars Sol Date (MSD / MTC).',
    fields: [
      {
        key: 'timezone',
        label: 'IANA Timezone',
        type: 'text',
        defaultValue: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        placeholder: 'Asia/Kolkata, UTC, America/New_York',
      },
    ],
    run: (args) => {
      const r = calcWorldTime(String(args.timezone || 'UTC'));
      return {
        formatted: `**Mission Clock (${r.timezone})**\n- Local time: ${r.formatted}\n- UTC: ${r.utc}\n- Julian Date: ${r.julianDate}\n- Mars Sol Date: Sol ${r.marsSolDate} (${r.marsMtc})`,
        metrics: [
          { label: 'Julian Date', value: String(r.julianDate) },
          { label: 'Mars Sol', value: String(r.marsSolDate), unit: 'MSD' },
          { label: 'Mars Time', value: r.marsMtc },
        ],
      };
    },
  },
  {
    id: 'planetary_weight',
    name: 'Surface Weight Comparator',
    category: 'Telemetry',
    description: 'Compare how much an astronaut or payload weighs on any planet or moon.',
    fields: [
      { key: 'weight_kg', label: 'Earth Mass / Weight (kg)', type: 'number', defaultValue: '75', placeholder: '75' },
      {
        key: 'body',
        label: 'Target World',
        type: 'select',
        defaultValue: 'mars',
        options: Object.keys(CELESTIAL_BODIES),
      },
    ],
    run: (args) => {
      const r = calcPlanetaryWeight(Number(args.weight_kg), String(args.body));
      return {
        formatted: `**Weight on ${r.body}**\n- ${r.earthWeightKg} kg on Earth feels like **${r.equivalentKg} kg** on ${r.body}\n- Downward force: ${r.newtons} N (gravity ${r.gravityMs2} m/s²)`,
        metrics: [
          { label: 'Feels Like', value: String(r.equivalentKg), unit: 'kg' },
          { label: 'Force', value: String(r.newtons), unit: 'N' },
          { label: 'Gravity', value: String(r.gravityMs2), unit: 'm/s²' },
        ],
      };
    },
  },
];
