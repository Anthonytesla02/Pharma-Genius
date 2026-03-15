import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

router.post("/ai/drug-info", async (req, res) => {
  const { query, type } = req.body;
  if (!query) {
    res.status(400).json({ error: "Query is required" });
    return;
  }

  const prompt = type === "brand"
    ? `You are a pharmacology expert. Provide detailed information about the drug brand "${query}". Return ONLY a valid JSON object with these fields:
{
  "brandName": "string",
  "activeIngredients": ["array", "of", "strings"],
  "drugGroup": "pharmacological class/group",
  "indications": "main uses and indications",
  "contraindications": "contraindications and cautions",
  "sideEffects": "common and serious side effects",
  "mechanism": "mechanism of action",
  "notes": "any additional clinical notes"
}
If the drug is not recognized, still provide the JSON with empty or unknown values. No markdown, no explanation, just pure JSON.`
    : `You are a pharmacology expert. Provide information about drugs containing the active ingredient "${query}". Return ONLY a valid JSON object with these fields:
{
  "brandName": "most common brand name(s) separated by commas",
  "activeIngredients": ["${query}"],
  "drugGroup": "pharmacological class/group",
  "indications": "main uses and indications",
  "contraindications": "contraindications and cautions",
  "sideEffects": "common and serious side effects",
  "mechanism": "mechanism of action",
  "notes": "any additional clinical notes"
}
No markdown, no explanation, just pure JSON.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.choices[0]?.message?.content || "{}";
  
  try {
    const parsed = JSON.parse(content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
    res.json(parsed);
  } catch {
    res.json({ error: "Failed to parse AI response", raw: content });
  }
});

export default router;
