import dotenv from "dotenv";
import express from "express";
import OpenAI from "openai";
import { InferenceClient } from "@huggingface/inference";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

function extractJsonObject(rawText) {
  if (!rawText) return null;

  const trimmed = String(rawText).trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      return null;
    }

    const slice = candidate.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(slice);
    } catch {
      return null;
    }
  }
}

function itineraryToText(itinerary) {
  const days = Array.isArray(itinerary?.days) ? itinerary.days : [];
  const tips = Array.isArray(itinerary?.practicalTips) ? itinerary.practicalTips : [];

  const dayBlocks = days
    .map((day, index) => {
      const dayNumber = Number(day?.day) || index + 1;
      const title = String(day?.title || `Programme du jour ${dayNumber}`);
      const summary = String(day?.summary || "");
      const activities = Array.isArray(day?.activities) ? day.activities : [];

      const activityText = activities
        .map((item) => `- ${String(item)}`)
        .join("\n");

      return `Jour ${dayNumber} — ${title}\n${summary}\n${activityText}`.trim();
    })
    .join("\n\n");

  const tipsText = tips.length
    ? `\n\nConseils pratiques\n${tips.map((tip) => `- ${String(tip)}`).join("\n")}`
    : "";

  return `${dayBlocks}${tipsText}`.trim();
}

async function blobToDataUrl(blob) {
  const buffer = Buffer.from(await blob.arrayBuffer());
  const mimeType = blob.type || "image/png";
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

app.post("/api/plan", async (req, res) => {
  try {
    const { cities, days, preferences } = req.body ?? {};

    if (!cities || !Array.isArray(cities) || cities.length === 0) {
      return res.status(400).json({ error: "Veuillez fournir au moins une ville ou zone." });
    }

    const parsedDays = Number(days);
    if (!Number.isInteger(parsedDays) || parsedDays <= 0 || parsedDays > 30) {
      return res.status(400).json({ error: "Le nombre de jours doit être un entier entre 1 et 30." });
    }

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: "La clé GROQ_API_KEY est manquante côté serveur." });
    }

    if (!process.env.HF_TOKEN) {
      return res.status(500).json({ error: "La clé HF_TOKEN est manquante côté serveur." });
    }

    const groqClient = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
    const hfClient = new InferenceClient(process.env.HF_TOKEN);

    const normalizedCities = cities
      .map((city) => String(city).trim())
      .filter(Boolean)
      .slice(0, 12);

    const userPrompt = `
Tu es un expert voyage en Inde.
Crée un itinéraire de ${parsedDays} jours.
Villes ou zones de base: ${normalizedCities.join(", ")}.
Préférences utilisateur: ${String(preferences || "Aucune préférence spécifique").trim()}.

Contraintes:
- Réponds uniquement en JSON valide, sans markdown.
- Respecte exactement ce schéma:
{
  "days": [
    {
      "day": 1,
      "title": "Titre court de la journée",
      "summary": "Résumé en 1 phrase",
      "activities": ["activité 1", "activité 2", "activité 3"],
      "imagePrompt": "Prompt visuel détaillé en français pour illustrer la journée"
    }
  ],
  "practicalTips": ["conseil 1", "conseil 2"]
}
- Le tableau days doit contenir exactement ${parsedDays} objets.
- Chaque activities doit contenir entre 3 et 5 éléments.
- Les prompts image doivent décrire clairement l'ambiance, le lieu, l'heure et le style photo réaliste.
`;

    const response = await groqClient.responses.create({
      model: "openai/gpt-oss-20b",
      input: userPrompt,
    });

    const parsed = extractJsonObject(response.output_text);
    if (!parsed || !Array.isArray(parsed.days)) {
      return res.status(500).json({ error: "Impossible de parser la réponse de génération." });
    }

    const daysPlan = parsed.days.slice(0, parsedDays);

    const daysWithImages = await Promise.all(
      daysPlan.map(async (day, index) => {
        const dayNumber = Number(day?.day) || index + 1;
        const fallbackPrompt = `Photo réaliste de voyage en Inde, journée ${dayNumber}, ${normalizedCities.join(", ")}`;
        const imagePrompt = String(day?.imagePrompt || fallbackPrompt).trim();

        try {
          const image = await hfClient.textToImage({
            provider: "nscale",
            model: "black-forest-labs/FLUX.1-schnell",
            inputs: imagePrompt,
            parameters: { num_inference_steps: 5 },
          });

          const imageDataUrl = await blobToDataUrl(image);
          return {
            day: dayNumber,
            title: String(day?.title || `Jour ${dayNumber}`),
            summary: String(day?.summary || ""),
            activities: Array.isArray(day?.activities)
              ? day.activities.map((item) => String(item))
              : [],
            imagePrompt,
            imageDataUrl,
          };
        } catch {
          return {
            day: dayNumber,
            title: String(day?.title || `Jour ${dayNumber}`),
            summary: String(day?.summary || ""),
            activities: Array.isArray(day?.activities)
              ? day.activities.map((item) => String(item))
              : [],
            imagePrompt,
            imageDataUrl: null,
          };
        }
      })
    );

    const itinerary = {
      days: daysWithImages,
      practicalTips: Array.isArray(parsed.practicalTips)
        ? parsed.practicalTips.map((tip) => String(tip)).slice(0, 5)
        : [],
    };

    return res.json({
      planText: itineraryToText(itinerary),
      itinerary,
    });
  } catch (error) {
    const message = error?.message || "Erreur inconnue";
    return res.status(500).json({ error: `Erreur lors de la génération: ${message}` });
  }
});

app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});