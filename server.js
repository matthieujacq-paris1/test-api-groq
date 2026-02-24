import dotenv from "dotenv";
import express from "express";
import OpenAI from "openai";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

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

    const client = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });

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
- Réponds en français.
- Donne un plan par jour (Jour 1, Jour 2, etc.).
- Pour chaque jour, propose 3 à 5 idées d'activités ou lieux réalistes (ville ou alentours).
- Mentionne brièvement les temps de trajet si changement de zone important.
- Équilibre monuments, culture, nature et nourriture locale quand possible.
- Termine avec une section "Conseils pratiques" en 5 puces maximum.
`;

    const response = await client.responses.create({
      model: "openai/gpt-oss-20b",
      input: userPrompt,
    });

    return res.json({
      planText: response.output_text || "Aucun résultat généré.",
    });
  } catch (error) {
    const message = error?.message || "Erreur inconnue";
    return res.status(500).json({ error: `Erreur lors de la génération: ${message}` });
  }
});

app.listen(port, () => {
  console.log(`Serveur démarré sur http://localhost:${port}`);
});