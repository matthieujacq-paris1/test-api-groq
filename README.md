# test-api-groq

Application web simple pour générer une liste de lieux à visiter et de choses à faire en Inde selon:
- les villes/zones fournies par l'utilisateur,
- le nombre de jours choisi.

Le backend utilise l'API Groq via le SDK `openai`.

## Prérequis

- Node.js 20+
- Une clé API Groq

## Installation

```bash
npm install
```

Créez un fichier `.env` à la racine:

```bash
GROQ_API_KEY=votre_cle_api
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