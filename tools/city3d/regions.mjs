// The squares outside Toronto, grouped into regions. Each region has one file of tall buildings, one ground overview,
// and (away from Lake Ontario's block) one water file, which the site loads when someone goes there.
import fs from "fs";
export const NAMES = ["west", "peel", "york", "durham", "stratford", "kitchener", "guelph", "barrie", "niagara", "stcatharines"];
export function region(k) {
  const [x, y] = k.split("-").map(Number);
  if (x < 2260) return "stratford"; if (x < 2267) return "kitchener"; if (x < 2273 && y > 2990) return "guelph"; if (y < 2971) return "barrie";
  if (y > 3003) return x > 2294 ? "niagara" : "stcatharines";
  return x < 2279 ? "west" : x < 2284 && y > 2981 ? "peel" : x < 2294 ? (y > 2991 ? "peel" : "york") : "durham";
}
export const tiles = dir => { const t = JSON.parse(fs.readFileSync(dir + "/tiles.json")); return { add: t.add, edge: t.edge, all: new Set([...t.add, ...t.edge]) }; };
