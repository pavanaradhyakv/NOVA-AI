type CodeLang = 'python' | 'typescript' | 'javascript' | 'react' | 'html' | 'cpp' | 'java' | 'sql';

function detectLang(q: string): CodeLang {
  const l = q.toLowerCase();
  if (/\b(python|py|pandas|flask|django)\b/.test(l)) return 'python';
  if (/\b(react|tsx|jsx|component|useeffect|usestate)\b/.test(l)) return 'react';
  if (/\b(typescript|ts)\b/.test(l)) return 'typescript';
  if (/\b(html|css|webpage|landing|navbar|button|form)\b/.test(l)) return 'html';
  if (/\b(c\+\+|cpp|arduino|ino|microcontroller)\b/.test(l)) return 'cpp';
  if (/\b(java|kotlin|android)\b/.test(l)) return 'java';
  if (/\b(sql|postgres|mysql|database query|select from)\b/.test(l)) return 'sql';
  return 'javascript';
}

export function synthesizeCodeResponse(query: string): { markdown: string; spoken: string } {
  const l = query.toLowerCase();
  const lang = detectLang(query);

  if (/\b(hohmann|orbit|rocket|delta[- ]?v|planet|space)\b/.test(l)) {
    if (lang === 'python') {
      return {
        markdown:
          '**Orbital Mechanics Toolkit (Python)**\n' +
          'Computes circular orbital velocity, period, and Hohmann transfer Δv offline:\n\n' +
          '```python\n' +
          'import math\n\n' +
          'AU = 1.495978707e11\n' +
          'MU_SUN = 1.32712440018e20\n\n' +
          'def hohmann_transfer(r1_au: float, r2_au: float) -> dict:\n' +
          '    r1, r2 = r1_au * AU, r2_au * AU\n' +
          '    a = (r1 + r2) / 2\n' +
          '    dv1 = abs(math.sqrt(MU_SUN * (2 / r1 - 1 / a)) - math.sqrt(MU_SUN / r1)) / 1000\n' +
          '    dv2 = abs(math.sqrt(MU_SUN / r2) - math.sqrt(MU_SUN * (2 / r2 - 1 / a))) / 1000\n' +
          '    days = round(math.pi * math.sqrt(a**3 / MU_SUN) / 86400)\n' +
          '    return {"departure_kms": round(dv1, 2), "arrival_kms": round(dv2, 2), "days": days}\n\n' +
          'print(hohmann_transfer(1.0, 1.524))  # Earth -> Mars\n' +
          '```\n' +
          '**Pitfall:** Keep all radii in meters to match `MU_SUN` (`m³/s²`) before dividing by `1000` for km/s.',
        spoken: 'I wrote a Python Hohmann transfer calculator using JPL constants and put it in the chat window.',
      };
    }
    return {
      markdown:
        '**Orbital Hohmann Transfer Function (TypeScript)**\n' +
        '```typescript\n' +
        'export function hohmannTransfer(r1Au: number, r2Au: number) {\n' +
        '  const AU = 1.495978707e11;\n' +
        '  const MU_SUN = 1.32712440018e20;\n' +
        '  const r1 = r1Au * AU;\n' +
        '  const r2 = r2Au * AU;\n' +
        '  const a = (r1 + r2) / 2;\n' +
        '  const dv1 = Math.abs(Math.sqrt(MU_SUN * (2 / r1 - 1 / a)) - Math.sqrt(MU_SUN / r1)) / 1000;\n' +
        '  const dv2 = Math.abs(Math.sqrt(MU_SUN / r2) - Math.sqrt(MU_SUN * (2 / r2 - 1 / a))) / 1000;\n' +
        '  const days = Math.round((Math.PI * Math.sqrt(a ** 3 / MU_SUN)) / 86400);\n' +
        '  return { departureKmS: +dv1.toFixed(2), arrivalKmS: +dv2.toFixed(2), days };\n' +
        '}\n' +
        '```\n' +
        '**Pitfall:** Always convert AU to meters first; mixing km and m silently breaks Vis-Viva speeds.',
      spoken: 'I generated a TypeScript Hohmann transfer calculator in the chat window.',
    };
  }

  if (/\b(todo|task|list|counter|timer|stopwatch|app)\b/.test(l) || lang === 'react') {
    return {
      markdown:
        '**Interactive React Task Manager Component (TypeScript)**\n' +
        '```tsx\n' +
        'import { useState } from "react";\n\n' +
        'interface Task { id: string; title: string; done: boolean }\n\n' +
        'export function TaskList() {\n' +
        '  const [tasks, setTasks] = useState<Task[]>([]);\n' +
        '  const [draft, setDraft] = useState("");\n\n' +
        '  const addTask = () => {\n' +
        '    const title = draft.trim();\n' +
        '    if (!title) return;\n' +
        '    setTasks((prev) => [{ id: crypto.randomUUID(), title, done: false }, ...prev]);\n' +
        '    setDraft("");\n' +
        '  };\n\n' +
        '  const toggle = (id: string) =>\n' +
        '    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));\n\n' +
        '  return (\n' +
        '    <div>\n' +
        '      <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add task..." />\n' +
        '      <button onClick={addTask}>Add</button>\n' +
        '      <ul>\n' +
        '        {tasks.map((t) => (\n' +
        '          <li key={t.id} onClick={() => toggle(t.id)}>\n' +
        '            {t.done ? "[x] " : "[ ] "}{t.title}\n' +
        '          </li>\n' +
        '        ))}\n' +
        '      </ul>\n' +
        '    </div>\n' +
        '  );\n' +
        '}\n' +
        '```\n' +
        '**Pitfall:** Never use array index as `key` when prepending or deleting items—use stable IDs.',
      spoken: 'I wrote a clean React task list component with TypeScript and stable item keys.',
    };
  }

  if (/\b(sort|quicksort|mergesort|binary search|search|algorithm)\b/.test(l)) {
    if (lang === 'python') {
      return {
        markdown:
          '**Merge Sort (`O(n log n)`) & Binary Search (`O(log n)`) in Python**\n' +
          '```python\n' +
          'def merge_sort(arr: list[int]) -> list[int]:\n' +
          '    if len(arr) <= 1:\n' +
          '        return arr\n' +
          '    mid = len(arr) // 2\n' +
          '    left, right = merge_sort(arr[:mid]), merge_sort(arr[mid:])\n' +
          '    out, i, j = [], 0, 0\n' +
          '    while i < len(left) and j < len(right):\n' +
          '        if left[i] <= right[j]:\n' +
          '            out.append(left[i]); i += 1\n' +
          '        else:\n' +
          '            out.append(right[j]); j += 1\n' +
          '    return out + left[i:] + right[j:]\n' +
          '```\n' +
          '**Pitfall:** Merge sort is stable and guaranteed `O(n log n)` worst-case, unlike naive quicksort on already-sorted input.',
        spoken: 'I wrote a guaranteed n log n merge sort in Python for you.',
      };
    }
    return {
      markdown:
        '**Binary Search (`O(log n)`) in JavaScript**\n' +
        '```js\n' +
        'export function binarySearch(sorted, target) {\n' +
        '  let lo = 0, hi = sorted.length - 1;\n' +
        '  while (lo <= hi) {\n' +
        '    const mid = lo + ((hi - lo) >> 1);\n' +
        '    if (sorted[mid] === target) return mid;\n' +
        '    if (sorted[mid] < target) lo = mid + 1;\n' +
        '    else hi = mid - 1;\n' +
        '  }\n' +
        '  return -1;\n' +
        '}\n' +
        '```\n' +
        '**Pitfall:** Remember to sort numerically (`arr.sort((a, b) => a - b)`) first—JS `.sort()` defaults to alphabetical strings!',
      spoken: 'I wrote a binary search function in JavaScript and noted the numeric sort pitfall.',
    };
  }

  if (/\b(fibonacci|prime|palindrome|factorial|recursion|calculator)\b/.test(l)) {
    if (lang === 'python') {
      return {
        markdown:
          '**Fast Iterative Fibonacci & Prime Sieve (Python)**\n' +
          '```python\n' +
          'def fibonacci(n: int) -> list[int]:\n' +
          '    seq = []\n' +
          '    a, b = 0, 1\n' +
          '    for _ in range(max(0, n)):\n' +
          '        seq.append(a)\n' +
          '        a, b = b, a + b\n' +
          '    return seq\n\n' +
          'print(fibonacci(10))  # [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]\n' +
          '```\n' +
          '**Pitfall:** Naive recursive Fibonacci runs in exponential `O(2^n)` time; iterative generation runs in linear `O(n)` time and `O(1)` extra space.',
        spoken: 'I generated a linear-time Python Fibonacci generator in the chat.',
      };
    }
    return {
      markdown:
        '**Palindrome & Fibonacci Utilities (JavaScript)**\n' +
        '```js\n' +
        'export const isPalindrome = (s) => {\n' +
        '  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, "");\n' +
        '  return clean === [...clean].reverse().join("");\n' +
        '};\n\n' +
        'export const fibonacci = (n) => {\n' +
        '  const out = [];\n' +
        '  let a = 0, b = 1;\n' +
        '  for (let i = 0; i < n; i++) { out.push(a); [a, b] = [b, a + b]; }\n' +
        '  return out;\n' +
        '};\n' +
        '```\n' +
        '**Pitfall:** Strip spaces and punctuation before checking multi-word palindromes.',
      spoken: 'I added clean JavaScript utilities for palindromes and Fibonacci numbers.',
    };
  }

  if (lang === 'html') {
    return {
      markdown:
        '**Responsive Clean Card Grid (HTML + CSS)**\n' +
        '```html\n' +
        '<section class="grid">\n' +
        '  <article class="card"><h3>Mission Alpha</h3><p>Launch window nominal.</p></article>\n' +
        '  <article class="card"><h3>Mission Beta</h3><p>Orbit circularized at 400 km.</p></article>\n' +
        '</section>\n' +
        '<style>\n' +
        '  .grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }\n' +
        '  .card { padding: 1.25rem; border: 1px solid #26304d; border-radius: 12px; background: #0f1526; color: #f0f2f8; }\n' +
        '</style>\n' +
        '```\n' +
        '**Pitfall:** Use `minmax(min(240px, 100%), 1fr)` on ultra-narrow viewports so cards never cause horizontal scroll.',
      spoken: 'I wrote a responsive HTML and CSS grid snippet in the chat window.',
    };
  }

  if (lang === 'sql') {
    return {
      markdown:
        '**Parameterized Aggregation Query (SQL)**\n' +
        '```sql\n' +
        'SELECT\n' +
        '  planet,\n' +
        '  COUNT(*) AS mission_count,\n' +
        '  ROUND(AVG(delta_v_kms), 2) AS avg_delta_v\n' +
        'FROM missions\n' +
        'WHERE status = $1\n' +
        'GROUP BY planet\n' +
        'HAVING COUNT(*) >= 1\n' +
        'ORDER BY avg_delta_v ASC;\n' +
        '```\n' +
        '**Pitfall:** Always use parameterized placeholders (`$1` / `?`) instead of string concatenation to prevent SQL injection.',
      spoken: 'I wrote a clean parameterized SQL aggregation query for you.',
    };
  }

  if (lang === 'cpp') {
    return {
      markdown:
        '**Non-Blocking Arduino / C++ Sensor Loop**\n' +
        '```cpp\n' +
        'const unsigned long SAMPLE_MS = 250;\n' +
        'unsigned long prevMs = 0;\n\n' +
        'void setup() { Serial.begin(115200); }\n\n' +
        'void loop() {\n' +
        '  unsigned long now = millis();\n' +
        '  if (now - prevMs >= SAMPLE_MS) {\n' +
        '    prevMs = now;\n' +
        '    int val = analogRead(A0);\n' +
        '    Serial.println(val);\n' +
        '  }\n' +
        '}\n' +
        '```\n' +
        '**Pitfall:** Avoid `delay()` in real-time loops—`now - prevMs >= SAMPLE_MS` keeps inputs responsive and handles `millis()` rollover cleanly.',
      spoken: 'I wrote a non-blocking C++ Arduino sensor loop in the chat.',
    };
  }

  if (lang === 'java') {
    return {
      markdown:
        '**Clean Java Record & Stream Filter (Java 17+)**\n' +
        '```java\n' +
        'import java.util.List;\n\n' +
        'record Planet(String name, double gravityMs2) {}\n\n' +
        'public class Main {\n' +
        '  public static void main(String[] args) {\n' +
        '    var worlds = List.of(new Planet("Mars", 3.71), new Planet("Earth", 9.81), new Planet("Moon", 1.62));\n' +
        '    worlds.stream()\n' +
        '      .filter(p -> p.gravityMs2() < 5.0)\n' +
        '      .forEach(p -> System.out.println(p.name() + ": " + p.gravityMs2() + " m/s^2"));\n' +
        '  }\n' +
        '}\n' +
        '```\n' +
        '**Pitfall:** Java records are shallowly immutable—copy mutable collections defensively if passed into a record.',
      spoken: 'I wrote a modern Java 17 record and stream example in the chat.',
    };
  }

  if (lang === 'python') {
    return {
      markdown:
        '**Clean Python Script Template (CLI + Dataclass)**\n' +
        '```python\n' +
        'from dataclasses import dataclass\n\n' +
        '@dataclass(frozen=True)\n' +
        'class Item:\n' +
        '    name: str\n' +
        '    score: float\n\n' +
        'def top_items(items: list[Item], limit: int = 3) -> list[Item]:\n' +
        '    return sorted(items, key=lambda x: x.score, reverse=True)[:limit]\n\n' +
        'if __name__ == "__main__":\n' +
        '    data = [Item("Mars", 9.2), Item("Europa", 9.6), Item("Titan", 9.4)]\n' +
        '    print(top_items(data, 2))\n' +
        '```\n' +
        '**Pitfall:** Always guard script execution with `if __name__ == "__main__":` so importing the module does not trigger side effects.',
      spoken: 'I wrote a clean Python script template with dataclasses in the chat.',
    };
  }

  return {
    markdown:
      '**Async Retry Utility with Exponential Backoff (TypeScript / JS)**\n' +
      '```typescript\n' +
      'export async function withRetry<T>(fn: () => Promise<T>, retries = 3, baseMs = 250): Promise<T> {\n' +
      '  let lastErr: unknown;\n' +
      '  for (let attempt = 0; attempt <= retries; attempt++) {\n' +
      '    try {\n' +
      '      return await fn();\n' +
      '    } catch (err) {\n' +
      '      lastErr = err;\n' +
      '      if (attempt < retries) await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt));\n' +
      '    }\n' +
      '  }\n' +
      '  throw lastErr;\n' +
      '}\n' +
      '```\n' +
      '**Pitfall:** Only retry idempotent operations or transient failures—never blindly retry validation errors (`400`).',
    spoken: 'I generated a TypeScript exponential backoff utility in the chat window.',
  };
}
