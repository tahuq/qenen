// qenen: guid map
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const VERSION = "0.3.6";

const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export interface Finding { identifier: number; level: "OK" | "WARN" | "FIXABLE"; message: string; fixed: string }

const dash = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
const flip = (s: string) => s.match(/../g)!.reverse().join("");
/** Byte-swap the first three fields: the same 16 bytes read as a little-endian Microsoft GUID. */
export const msForm = (h: string) => flip(h.slice(0, 8)) + flip(h.slice(8, 12)) + flip(h.slice(12, 16)) + h.slice(16);
export const ulidToHex = (u: string) => [...u.toUpperCase()].reduce((a, c) => a * 32n + BigInt(B32.indexOf(c)), 0n).toString(16).padStart(32, "0");
const b64 = (h: string) => Buffer.from(h, "hex").toString("base64");
const validVersion = (h: string) => parseInt(h[12], 16) >= 1 && parseInt(h[12], 16) <= 8 && (parseInt(h[16], 16) & 0xc) === 8;

/** Map one identifier to its other representations and report problems. */
export function check(raw: string, n: number): Finding {
  const s = raw.trim();
  const mk = (level: Finding["level"], message: string, fixed = s): Finding => ({ identifier: n, level, message, fixed });
  if (/^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/.test(s)) {
    const hex = ulidToHex(s);
    return mk("OK", `ULID ${s.toUpperCase()} maps to UUID ${dash(hex)}; ULIDs use Crockford base32 and sort lexically by time`, s.toUpperCase());
  }
  const m = /^\{?([0-9a-fA-F]{8})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{12})\}?$/.exec(s);
  if (!m) return mk("WARN", "not a UUID, GUID or ULID");
  const hex = m.slice(1).join("").toLowerCase();
  const canon = dash(hex);
  if (/^0+$/.test(hex)) return mk("WARN", "the nil UUID (all zeros) often slips through validation", canon);
  if (!validVersion(hex)) {
    const sw = msForm(hex);
    return validVersion(sw)
      ? mk("WARN", `byte order of UUIDs differs in some Microsoft formats: as a little-endian GUID this is ${dash(sw)}`, canon)
      : mk("WARN", "version and variant bits match neither byte order", canon);
  }
  const v = parseInt(hex[12], 16);
  const note = v === 7 ? "version 7 is time-ordered" : v === 4 ? "version 4 is random" : `version ${v}`;
  const map = `GUID bytes ${dash(msForm(hex))}, base64 ${b64(hex)}, urn:uuid:${canon}`;
  if (canon !== s) {
    const why = s.startsWith("{") ? "braces" : !s.includes("-") ? "no hyphens" : "upper-case hex";
    return mk("FIXABLE", `stored with ${why}; canonical ${canon} (${note}); ${map}`, canon);
  }
  return mk("OK", `${note}; ${map}`);
}

export function run(argv: string[]): number {
  let json = false, stdin = false, apply = false, stop = false, quiet = false, file = "";
  for (const a of argv) {
    if (a === "--json") json = true;
    else if (a === "--apply") apply = true;
    else if (a === "--stop") stop = true;
    else if (a === "--no-output") quiet = true;
    else if (a === "--from-stdin" || a === "-") stdin = true;
    else if (a.startsWith("--")) { console.error(`qenen: unknown option ${a}`); return 2; }
    else file = a;
  }
  if (!stdin && !file) { console.error("usage: qenen FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : file, "utf8"); }
  catch { console.error(`qenen: cannot read ${stdin ? "stdin" : file}`); return 2; }
  const found: Finding[] = [];
  for (const row of text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"))) {
    found.push(check(row, found.length + 1));
    if (stop && found[found.length - 1].level !== "OK") break;
  }
  if (!quiet) {
    if (json) console.log(JSON.stringify(found.map(({ fixed, ...f }) => f), null, 2));
    else for (const f of found) console.log(`[${f.level}] qenen identifier=${f.identifier} ${f.message}`);
  }
  if (apply) {
    const out = found.map((f) => f.fixed).join("\n") + "\n";
    if (stdin) process.stdout.write(out);
    else writeFileSync(`${file}.fixed`, out);
  }
  return found.some((f) => f.level !== "OK") ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`${a} !== ${b}`); };
  eq(msForm("550e8400e29b41d4a716446655440000"), "00840e559be2d441a716446655440000");
  eq(ulidToHex("01ARZ3NDEKTSV4RRFFQ69G5FAV"), "01563e3ab5d3d6764c61efb99302bd5b");
  const f = check("550e8400-e29b-41d4-a716-446655440000", 1);
  eq(f.level, "OK");
  eq(f.message.includes("base64 VQ6EAOKbQdSnFkRmVUQAAA=="), true);
  eq(check("{550E8400-E29B-41D4-A716-446655440000}", 1).level, "FIXABLE");
  eq(check("00840e55-9be2-d441-a716-446655440000", 1).message.includes("550e8400"), true);
  eq(check("00000000-0000-0000-0000-000000000000", 1).level, "WARN");
  eq(check("nope", 1).level, "WARN");
  eq(run([]), 2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exitCode = run(args);
}
