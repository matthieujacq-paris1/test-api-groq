# test-api-groq

Application web simple pour générer une liste de lieux à visiter et de choses à faire en Inde selon:
- les villes/zones fournies par l'utilisateur,
- le nombre de jours choisi.

Le backend utilise:
- l'API Groq via le SDK `openai` (itinéraire),
- l'API Hugging Face Inference (génération d'image par jour).

## Prérequis

- Node.js 20+
- Une clé API Groq
- Un token Hugging Face (`HF_TOKEN`)

## Installation

```bash
npm install
```

Créez un fichier `.env` à la racine:

```bash
GROQ_API_KEY=votre_cle_api
HF_TOKEN=votre_token_huggingface
PORT=3000
```

## Lancer l'application

```bash
npm start
```

Ouvrir ensuite:

`http://localhost:3000`

## Développement (watch)

```bash
npm run dev
```