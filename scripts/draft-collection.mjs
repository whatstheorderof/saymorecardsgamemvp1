import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export async function draftCards({ title, brief, prefix, reference }, request = fetch) {
  if (!/^[A-Z]{2,8}$/.test(prefix)) throw new Error("Use a new 2-8 letter uppercase card prefix.");
  if (!Array.isArray(reference) || !reference.length) throw new Error("Provide an existing card catalog.");
  if (reference.some(c => c.id?.startsWith(prefix + "-"))) throw new Error("Card prefix is already in use.");
  const response = await request("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(120000),
    body: JSON.stringify({
      model: "gpt-6.2-sol", reasoning: { effort: "medium" }, store: false,
      input: [
        { role: "developer", content: "Draft ten distinct conversation cards for a host to ask aloud. Match the audience and depth. Use one short, open question per card. Avoid forced disclosures and spoilers. Examples illustrate tone only. Return a JSON object with a cards array." },
        { role: "user", content: JSON.stringify({ title, brief, examples: reference.slice(0, 5).map(c => c.prompt) }) }
      ],
      text: { format: { type: "json_schema", name: "card_drafts", strict: true, schema: {
        type: "object", additionalProperties: false, required: ["cards"], properties: {
          cards: { type: "array", items: { type: "object", additionalProperties: false,
            required: ["category","depth","mode","prompt"], properties: {
              category: { type: "string" }, depth: { type: "string", enum: ["Low","Medium","High"] },
              mode: { type: "string" }, prompt: { type: "string" }
            } } }
        }
      } } }
    })
  });
  if (!response.ok) throw new Error("OpenAI request failed (HTTP " + response.status + ").");
  const result = await response.json();
  if (result.status !== "completed") throw new Error("Drafting did not complete.");
  const output = result.output.flatMap(item => item.content || []).filter(c => c.type === "output_text");
  const { cards } = JSON.parse(output.map(c => c.text).join(""));
  if (!Array.isArray(cards) || cards.length !== 10) throw new Error("Expected ten drafts.");
  const normalize = q => q.toLowerCase().replace(/[^a-z0-9]/g, "");
  const seen = new Set(reference.map(c => normalize(c.prompt)));
  return cards.map(({ prompt, category, depth, mode }, i) => {
    const level = ["Low", "Medium", "High"].indexOf(depth) + 1;
    if (!level || !category?.trim() || !mode?.trim() || !prompt?.trim().endsWith("?") || seen.has(normalize(prompt)))
      throw new Error("Invalid or duplicate draft. No output written.");
    seen.add(normalize(prompt));
    return { id: prefix + "-" + String(i + 1).padStart(2,"0"), set: title, category, type: "Question",
      level: "Level " + level, mode, depth, prompt, note: "Editorial draft. Review before publication." };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [catalog, title, prefix, brief, out] = process.argv.slice(2);
  if (!out || !process.env.OPENAI_API_KEY) throw new Error("Set OPENAI_API_KEY and supply: catalog.json title PREFIX brief output.json");
  const reference = JSON.parse(await readFile(catalog, "utf8"));
  const cards = await draftCards({ title, brief, prefix, reference });
  await writeFile(out, JSON.stringify(cards, null, 2) + "\n", { flag: "wx" });
}
