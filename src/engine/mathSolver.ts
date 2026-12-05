import { evaluateMathExpression } from './cosmosTools';

export interface MathSolution {
  title: string;
  markdown: string;
  spoken: string;
}

function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  if (n % 2 === 0) return n === 2;
  for (let i = 3; i * i <= n; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

function primeFactors(n: number): number[] {
  const factors: number[] = [];
  let rem = Math.abs(Math.floor(n));
  let d = 2;
  while (d * d <= rem && factors.length < 64) {
    while (rem % d === 0) {
      factors.push(d);
      rem /= d;
    }
    d = d === 2 ? 3 : d + 2;
  }
  if (rem > 1) factors.push(rem);
  return factors;
}

function parseLinearSide(side: string): { coeffX: number; constant: number } | null {
  const cleaned = side.replace(/\s+/g, '').replace(/-/g, '+-');
  const parts = cleaned.split('+').filter(Boolean);
  let coeffX = 0;
  let constant = 0;
  for (const part of parts) {
    const xMatch = part.match(/^([+-]?(?:\d+(?:\.\d+)?)?)x$/i);
    if (xMatch) {
      const raw = xMatch[1];
      if (raw === '' || raw === '+') coeffX += 1;
      else if (raw === '-') coeffX -= 1;
      else coeffX += Number(raw);
    } else if (/^[+-]?\d+(?:\.\d+)?$/.test(part)) {
      constant += Number(part);
    } else {
      return null;
    }
  }
  return { coeffX, constant };
}

export function trySolveMath(rawQuery: string): MathSolution | null {
  const q = rawQuery.trim();
  const l = q.toLowerCase();

  // 1. Quadratic equation: ax^2 + bx + c = 0
  const quadMatch = q
    .replace(/\s+/g, '')
    .match(/([+-]?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?)x([+-]\d+(?:\.\d+)?)?=0/i);
  if (quadMatch) {
    const parseCoef = (s: string | undefined) => {
      if (!s || s === '+') return 1;
      if (s === '-') return -1;
      return Number(s);
    };
    const a = parseCoef(quadMatch[1]);
    const b = parseCoef(quadMatch[2]);
    const c = quadMatch[3] ? Number(quadMatch[3]) : 0;
    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const disc = b * b - 4 * a * c;
      if (disc > 0) {
        const r1 = Number(((-b + Math.sqrt(disc)) / (2 * a)).toFixed(4));
        const r2 = Number(((-b - Math.sqrt(disc)) / (2 * a)).toFixed(4));
        return {
          title: 'Quadratic Solver',
          markdown:
            `**Quadratic Equation Solution**\n` +
            `- Coefficients: \`a = ${a}\`, \`b = ${b}\`, \`c = ${c}\`\n` +
            `- Discriminant: \`Δ = b² − 4ac = ${disc}\`\n` +
            `- Real roots: **x₁ = ${r1}** and **x₂ = ${r2}**`,
          spoken: `That quadratic equation has two real roots: x equals ${r1} and x equals ${r2}.`,
        };
      }
      if (disc === 0) {
        const r = Number((-b / (2 * a)).toFixed(4));
        return {
          title: 'Quadratic Solver',
          markdown: `**Quadratic Equation Solution**\n- Discriminant: \`Δ = 0\`\n- Repeated real root: **x = ${r}**`,
          spoken: `That quadratic equation has one repeated root: x equals ${r}.`,
        };
      }
      const realPart = Number((-b / (2 * a)).toFixed(4));
      const imagPart = Number((Math.sqrt(-disc) / (2 * a)).toFixed(4));
      return {
        title: 'Quadratic Solver',
        markdown:
          `**Quadratic Equation Solution**\n` +
          `- Discriminant: \`Δ = ${disc}\` (negative → complex roots)\n` +
          `- Roots: **x = ${realPart} ± ${imagPart}i**`,
        spoken: `Since the discriminant is negative, the complex roots are ${realPart} plus or minus ${imagPart} i.`,
      };
    }
  }

  // 2. Linear equation in x: e.g. "solve 2x + 5 = 15" or "3x - 4 = x + 10"
  const linMatch = q.match(/(?:solve\s+)?([0-9xX+\-.\s]+)=([0-9xX+\-.\s]+)/);
  if (linMatch && /x/i.test(linMatch[0]) && !/\^/.test(linMatch[0])) {
    const left = parseLinearSide(linMatch[1]);
    const right = parseLinearSide(linMatch[2]);
    if (left && right) {
      const netX = left.coeffX - right.coeffX;
      const netConst = right.constant - left.constant;
      if (netX === 0) {
        const msg = netConst === 0 ? 'Every real number is a solution (identity).' : 'No solution (contradiction).';
        return { title: 'Linear Solver', markdown: `**Linear Equation**\n${msg}`, spoken: msg };
      }
      const x = Number((netConst / netX).toFixed(6));
      return {
        title: 'Linear Solver',
        markdown:
          `**Step-by-Step Linear Solution**\n` +
          `1. Equation: \`${linMatch[1].trim()} = ${linMatch[2].trim()}\`\n` +
          `2. Collect \`x\` terms and constants: \`${netX}x = ${netConst}\`\n` +
          `3. Divide by \`${netX}\`: **x = ${x}**`,
        spoken: `Collecting x terms gives ${netX} x equals ${netConst}, so x equals ${x}.`,
      };
    }
  }

  // 3. Percentages: "15% of 240" or "25 is what percent of 80"
  const pctOf = q.match(/(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/i);
  if (pctOf) {
    const p = Number(pctOf[1]);
    const base = Number(pctOf[2]);
    const ans = Number(((p / 100) * base).toFixed(6));
    return {
      title: 'Percentage',
      markdown: `**Percentage Calculation**\n- \`${p}%\` of \`${base}\` = **${ans}**`,
      spoken: `${p} percent of ${base} is ${ans}.`,
    };
  }

  // 4. Prime check & factorization
  const primeMatch = l.match(/(?:is\s+(\d+)\s+(?:a\s+)?prime|prime\s+factors?\s+of\s+(\d+)|factorize\s+(\d+))/);
  if (primeMatch) {
    const n = Number(primeMatch[1] || primeMatch[2] || primeMatch[3]);
    if (n > 1 && n <= 1e12) {
      const prime = isPrime(n);
      const factors = primeFactors(n);
      const md = prime
        ? `**${n.toLocaleString()} is a prime number.** Its only positive divisors are 1 and ${n.toLocaleString()}.`
        : `**${n.toLocaleString()} is composite.**\n- Prime factorization: \`${factors.join(' × ')}\``;
      return {
        title: 'Number Theory',
        markdown: md,
        spoken: prime ? `${n} is a prime number.` : `${n} is not prime. Its prime factors are ${factors.join(' times ')}.`,
      };
    }
  }

  // 5. Factorial: "factorial of 7" or "7!"
  const factMatch = q.match(/(?:factorial\s+of\s+(\d+)|^(\d+)!$)/i);
  if (factMatch) {
    const n = Number(factMatch[1] || factMatch[2]);
    if (n >= 0 && n <= 170) {
      let res = 1;
      for (let i = 2; i <= n; i++) res *= i;
      const out = res > 1e12 ? res.toExponential(6) : res.toLocaleString();
      return {
        title: 'Factorial',
        markdown: `**Factorial**\n\`${n}!\` = **${out}**`,
        spoken: `${n} factorial is ${out}.`,
      };
    }
  }

  // 6. Statistics on a list of numbers: "mean / average / median of 10, 20, 35, 40"
  if (/\b(mean|average|median|std|standard deviation|sum)\b/.test(l)) {
    const nums = (q.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
    if (nums.length >= 3) {
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / nums.length;
      const sorted = [...nums].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const variance = nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / nums.length;
      const std = Math.sqrt(variance);
      return {
        title: 'Statistics',
        markdown:
          `**Dataset Statistics (${nums.length} values)**\n` +
          `- **Mean (average):** \`${Number(mean.toFixed(4))}\`\n` +
          `- **Median:** \`${Number(median.toFixed(4))}\`\n` +
          `- **Sum:** \`${Number(sum.toFixed(4))}\` · **Min / Max:** \`${sorted[0]}\` / \`${sorted[sorted.length - 1]}\`\n` +
          `- **Standard deviation (σ):** \`${Number(std.toFixed(4))}\``,
        spoken: `For those ${nums.length} numbers, the average is ${Number(mean.toFixed(2))}, the median is ${Number(median.toFixed(2))}, and the total sum is ${Number(sum.toFixed(2))}.`,
      };
    }
  }

  // 7. Geometry quick formulas: area of circle / sphere
  const circleMatch = l.match(/(?:area|circumference)\s+of\s+(?:a\s+)?circle.*?(?:radius|r)\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/);
  if (circleMatch) {
    const r = Number(circleMatch[1]);
    const area = Number((Math.PI * r * r).toFixed(4));
    const circ = Number((2 * Math.PI * r).toFixed(4));
    return {
      title: 'Geometry',
      markdown: `**Circle (r = ${r})**\n- Area (\`πr²\`): **${area}**\n- Circumference (\`2πr\`): **${circ}**`,
      spoken: `A circle with radius ${r} has an area of ${area} and a circumference of ${circ}.`,
    };
  }

  // 8. Pure or prefixed scientific arithmetic expression
  const expr = q
    .replace(/^(what\s+is|what's|calculate|calc|compute|solve|evaluate|=)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();

  const looksLikeExpr =
    /^[\d\s+\-*/%^().,×÷−e]+$/.test(expr) ||
    (/^(sqrt|sin|cos|tan|log|ln|abs|exp|pi)\b/i.test(expr) && /\d/.test(expr));

  if (looksLikeExpr && /[+\-*/%^×÷−()]/.test(expr)) {
    try {
      const val = evaluateMathExpression(expr);
      const display =
        Math.abs(val) >= 1e9 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)
          ? val.toExponential(6)
          : String(Number(val.toPrecision(10)));
      return {
        title: 'Calculator',
        markdown: `**Calculation**\n\`${expr}\` = **${display}**`,
        spoken: `The result is ${display}.`,
      };
    } catch {
      return null;
    }
  }

  return null;
}
