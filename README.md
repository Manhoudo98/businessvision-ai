# BusinessVision AI — MVP 1.1 (API OpenAI sécurisée)

Application web en français pour aider les porteurs de projet à explorer des opportunités entrepreneuriales à partir de leur budget et de leur profil.

## Nouveautés de la version 1.1

- API Node.js / Express pour ne jamais exposer la clé OpenAI dans le navigateur.
- Endpoint `/api/analyze` : génère cinq opportunités structurées avec hypothèses budgétaires, étapes et risques.
- Endpoint `/api/coach` : réponses du coach entrepreneurial par IA.
- Validation des entrées, limitation du nombre de requêtes et en-têtes de sécurité.
- Mode démonstration conservé si l'API n'est pas encore configurée.

## Prérequis

- Node.js 20 ou plus récent.
- Une clé API OpenAI et un compte API avec une méthode de paiement/crédits activés. L'abonnement ChatGPT ne comprend pas automatiquement l'utilisation de l'API.

## Installation

1. Décompresser le ZIP.
2. Ouvrir un terminal dans le dossier `businessvision-ai`.
3. Installer les dépendances :

   ```bash
   npm install
   ```

4. Copier `.env.example` vers `.env`.
5. Ouvrir `.env` et remplacer `remplacer_par_votre_cle_api` par votre clé API OpenAI. Conserver la clé uniquement dans `.env`.
6. Démarrer :

   ```bash
   npm start
   ```

7. Ouvrir `http://localhost:3000` dans le navigateur.

## Configuration

Variables disponibles dans `.env` :

- `OPENAI_API_KEY` : clé API secrète.
- `OPENAI_MODEL` : modèle à utiliser (par défaut `gpt-4.1-mini`).
- `PORT` : port local (par défaut `3000`).

## Vérifier la connexion IA

Ouvrir `http://localhost:3000/api/health`. Le champ `aiConfigured` doit afficher `true` si la clé est chargée.

## Sécurité et limites

- Ne jamais publier le fichier `.env`, ni envoyer la clé API par message.
- La limitation de débit actuelle est basique et en mémoire ; avant une mise en production, ajouter une protection anti-abus plus robuste, authentification, quotas par utilisateur et suivi des coûts.
- Les recommandations sont des pistes de réflexion. Les estimations ne sont pas des devis ni des données de marché vérifiées. Les prix, fournisseurs, taxes, règles sectorielles et la demande doivent être vérifiés localement.
- Aucune rentabilité n'est garantie. Le produit ne remplace pas un expert-comptable, un juriste ou un spécialiste du secteur.
- Les projets restent enregistrés dans le navigateur (`localStorage`) à ce stade. Supabase, comptes utilisateurs, sauvegarde cloud et paiements seront les étapes suivantes.

## Structure

- `index.html` : interface.
- `styles.css` : styles responsive.
- `app.js` : interactions du navigateur.
- `server.js` : serveur et endpoints IA.
- `.env.example` : modèle de configuration (sans secret).
