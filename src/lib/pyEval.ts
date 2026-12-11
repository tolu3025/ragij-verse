/**
 * Lightweight, safe Python-subset evaluator for VERSE beginner/intermediate
 * code_fill and mini_sandbox tasks (variables, booleans, None, strings,
 * numbers, comparisons, if / elif / else, print).
 *
 * Runs synchronously with zero network dependencies and never touches eval/DOM.
 */

export type PyVal = string | number | boolean | null;

export interface PyRunResult {
  env: Record<string, PyVal>;
  logs: string[];
  error: string | null;
}

function parseAtom(raw: string, env: Record<string, PyVal>): PyVal {
  const s = raw.trim();
  if (!s) throw new Error("Empty value — replace `___` with a value.");
  if (s === "___") throw new Error("Replace `___` with your answer.");
  if (s === "True") return true;
  if (s === "False") return false;
  if (s === "None") return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
    return s.slice(1, -1);
  }
  if (/^[A-Za-z_]\w*$/.test(s)) {
    if (s in env) return env[s];
    throw new Error(`NameError: '${s}' is not defined (did you forget quotes around text?)`);
  }
  // Simple string/number + expression
  const plusIdx = findTopLevelOp(s, "+");
  if (plusIdx > 0) {
    const left = parseAtom(s.slice(0, plusIdx), env);
    const right = parseAtom(s.slice(plusIdx + 1), env);
    if (typeof left === "number" && typeof right === "number") return left + right;
    return String(left) + String(right);
  }
  throw new Error(`Could not understand expression: ${s}`);
}

function findTopLevelOp(s: string, op: string): number {
  let quote: string | null = null;
  for (let i = 0; i <= s.length - op.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (s.slice(i, i + op.length) === op) return i;
  }
  return -1;
}

function evalCondition(cond: string, env: Record<string, PyVal>): boolean {
  const s = cond.trim();
  if (s.includes("___")) throw new Error("Replace `___` with a comparison operator like `>` or `<`.");

  // Handle 'or' then 'and'
  const orMatch = s.match(/^(.+?)\s+or\s+(.+)$/);
  if (orMatch) return evalCondition(orMatch[1], env) || evalCondition(orMatch[2], env);
  const andMatch = s.match(/^(.+?)\s+and\s+(.+)$/);
  if (andMatch) return evalCondition(andMatch[1], env) && evalCondition(andMatch[2], env);
  const notMatch = s.match(/^not\s+(.+)$/);
  if (notMatch) return !evalCondition(notMatch[1], env);

  const ops = ["==", "!=", ">=", "<=", ">", "<"] as const;
  for (const op of ops) {
    const idx = findTopLevelOp(s, op);
    if (idx > 0) {
      const a = parseAtom(s.slice(0, idx), env);
      const b = parseAtom(s.slice(idx + op.length), env);
      switch (op) {
        case "==":
          return a === b;
        case "!=":
          return a !== b;
        case ">=":
          return Number(a) >= Number(b);
        case "<=":
          return Number(a) <= Number(b);
        case ">":
          return Number(a) > Number(b);
        case "<":
          return Number(a) < Number(b);
      }
    }
  }
  const val = parseAtom(s, env);
  return Boolean(val);
}

function stripComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') quote = ch;
    if (ch === "#") return line.slice(0, i);
  }
  return line;
}

export function runPythonSubset(code: string, initialEnv: Record<string, PyVal> = {}): PyRunResult {
  const env: Record<string, PyVal> = { ...initialEnv };
  const logs: string[] = [];
  const rawLines = code.replace(/\r\n/g, "\n").split("\n");

  const lines = rawLines
    .map((l, idx) => {
      const cleaned = stripComment(l);
      const trimmed = cleaned.trim();
      const indent = cleaned.length - cleaned.trimStart().length;
      return { lineNo: idx + 1, indent, text: trimmed };
    })
    .filter((l) => l.text.length > 0);

  try {
    let i = 0;
    const execBlock = (minIndent: number) => {
      let lastIfMatched = false;
      while (i < lines.length && lines[i].indent >= minIndent) {
        const cur = lines[i];
        const t = cur.text;

        if (t.startsWith("if ") && t.endsWith(":")) {
          const cond = t.slice(3, -1);
          const matched = evalCondition(cond, env);
          lastIfMatched = matched;
          const baseIndent = cur.indent;
          i++;
          if (i < lines.length && lines[i].indent > baseIndent) {
            const childIndent = lines[i].indent;
            if (matched) execBlock(childIndent);
            else while (i < lines.length && lines[i].indent > baseIndent) i++;
          } else {
            throw new Error(`Line ${cur.lineNo}: expected an indented line after 'if'.`);
          }
          continue;
        }

        if (t.startsWith("elif ") && t.endsWith(":")) {
          const cond = t.slice(5, -1);
          const shouldRun = !lastIfMatched && evalCondition(cond, env);
          if (shouldRun) lastIfMatched = true;
          const baseIndent = cur.indent;
          i++;
          if (i < lines.length && lines[i].indent > baseIndent) {
            const childIndent = lines[i].indent;
            if (shouldRun) execBlock(childIndent);
            else while (i < lines.length && lines[i].indent > baseIndent) i++;
          }
          continue;
        }

        if (t === "else:") {
          const shouldRun = !lastIfMatched;
          lastIfMatched = true;
          const baseIndent = cur.indent;
          i++;
          if (i < lines.length && lines[i].indent > baseIndent) {
            const childIndent = lines[i].indent;
            if (shouldRun) execBlock(childIndent);
            else while (i < lines.length && lines[i].indent > baseIndent) i++;
          }
          continue;
        }

        lastIfMatched = false;

        const printMatch = t.match(/^print\((.*)\)$/);
        if (printMatch) {
          logs.push(String(parseAtom(printMatch[1], env)));
          i++;
          continue;
        }

        const assignMatch = t.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
        if (assignMatch) {
          const [, name, rhs] = assignMatch;
          env[name] = parseAtom(rhs, env);
          i++;
          continue;
        }

        throw new Error(`Line ${cur.lineNo}: couldn't parse "${t}"`);
      }
    };

    execBlock(0);
    return { env, logs, error: null };
  } catch (e) {
    return { env, logs, error: e instanceof Error ? e.message : String(e) };
  }
}
