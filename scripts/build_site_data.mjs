import fs from "node:fs/promises";
import path from "node:path";

const source = JSON.parse(
  await fs.readFile("outputs/say-more-1050-online-game/say_more_1050_card_library.json", "utf8"),
).rows;

const cards = source.map((row) => ({
  id: row.ID,
  set: row.Set,
  category: row.Category,
  type: row["Card Type"],
  level: row.Level,
  mode: row["Suggested Mode"],
  depth: row.Depth,
  prompt: row.Prompt,
  note: row["Facilitator Note"],
}));

for (const pack of ["actor-interviews", "potential-partners", "personal-feedback"]) {
  cards.push(...JSON.parse(await fs.readFile(`content/${pack}.json`, "utf8")));
}
const packs = [];
const normal = value => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const prompts = new Set(cards.map(card => normal(card.prompt)));
for (const file of (await fs.readdir("content/collections")).filter(f => f.endsWith(".json")).sort()) {
  const pack = JSON.parse(await fs.readFile(path.join("content/collections", file), "utf8"));
  const pilot = pack.format === "pilot";
  if (pack.prompts.length !== (pilot ? 8 : 50)) throw new Error("Unexpected pack size: " + file);
  const depths = ["Low","Medium","High"];
  if (pilot && (pack.depths?.length !== 8 || !pack.depths.every(d => depths.includes(d)))) throw new Error("Invalid pilot depths: " + file);
  packs.push({name: pack.name, theme: pack.theme, description: pack.description});
  pack.prompts.forEach((prompt, i) => {
    if (!prompt.endsWith("?") || prompts.has(normal(prompt))) throw new Error("Invalid or duplicate question: " + prompt);
    prompts.add(normal(prompt));
    const depth = pilot ? pack.depths[i] : depths[i < 20 ? 0 : i < 40 ? 1 : 2];
    cards.push({id: pack.id + "-" + String(i + 1).padStart(2, "0"), set: pack.name,
      category: pack.name, type: "Expansion", level: "Level " + (depths.indexOf(depth)+1),
      mode: "Paired", depth, prompt, note: ""});
  });
}
if (new Set(cards.map(card => card.id)).size !== cards.length) throw new Error("Duplicate card ID");

const bySet = cards.reduce((acc, card) => {
  acc[card.set] = (acc[card.set] ?? 0) + 1;
  return acc;
}, {});

const byCategory = cards.reduce((acc, card) => {
  acc[card.category] = (acc[card.category] ?? 0) + 1;
  return acc;
}, {});

await fs.mkdir("site", { recursive: true });
await fs.mkdir("lib", { recursive: true });
const roomPacks = {};
for (const c of cards.filter(c => ["Question","Expansion"].includes(c.type))) {
  (roomPacks[c.set] ??= []).push(c.id);
}
await fs.writeFile("lib/room-packs.json", JSON.stringify(roomPacks) + "\n");
await fs.writeFile(
  path.join("site", "cards.js"),
  `window.SAY_MORE_CARDS = ${JSON.stringify(cards, null, 2)};\nwindow.SAY_MORE_COUNTS = ${JSON.stringify({ bySet, byCategory }, null, 2)};\nwindow.SAY_MORE_PACKS = ${JSON.stringify(packs)};\n`,
  "utf8",
);

console.log(JSON.stringify({ cards: cards.length, bySet, byCategory }, null, 2));
