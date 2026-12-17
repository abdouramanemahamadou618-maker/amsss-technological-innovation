# Runtime AMSSS AI MANAGEMENT — Cloudflare Workers + D1

Cette version prépare un backend léger, une interface de pilotage, le stockage des tâches et la validation humaine. **Elle n'est pas encore déployée** : aucun accès Cloudflare n'a été utilisé et aucun secret n'est enregistré dans le dépôt.

## Fonctionnalités implémentées

Le tableau de bord est servi sur `/dashboard` après déploiement du Worker.
- Authentification par jeton Bearer `ADMIN_TOKEN`.
- Liste des six agents.
- Création et consultation des tâches dans D1.
- Génération de brouillons via Gemini API lorsque `GEMINI_API_KEY` est configurée.
- Passage systématique en statut `review` après génération.
- Décision humaine `approved` ou `rejected`, journalisée dans D1.
- Aucun endpoint de publication ou d'envoi de messages : les validations n'exécutent aucune action externe.

## Configuration à prévoir sur Cloudflare
1. Créer une base D1 nommée `amsss-ai-management`.
2. Remplacer le `database_id` dans `wrangler.jsonc` par l'identifiant retourné.
3. Appliquer la migration : `npx wrangler d1 migrations apply amsss-ai-management --remote`.
4. Définir les secrets Worker depuis le terminal :
   - `npx wrangler secret put ADMIN_TOKEN`
   - `npx wrangler secret put GEMINI_API_KEY`
5. Déployer : `npx wrangler deploy`.

Ne jamais mettre les valeurs des secrets dans ce dépôt, dans un fichier JSON ou dans un message public. L'URL d'origine autorisée est limitée au site AMSSS de production ; adapter `ALLOWED_ORIGIN` uniquement si une interface officielle est mise en place.

## IA et coût
Le modèle par défaut est `gemini-3.8-flash`. Google indique un accès gratuit à certains modèles sous réserve des quotas et de l'éligibilité du projet. Les conditions de gratuité peuvent varier. Ne pas associer de facturation Google Cloud ni activer une offre payante sans autorisation expresse. Si le projet n'est pas éligible au niveau gratuit, laisser la génération désactivée plutôt que d'activer la facturation.


## Confidentialité — important

Le niveau gratuit de Gemini peut utiliser les prompts et réponses pour améliorer les produits Google. Ne transmettez donc jamais à ce modèle des coordonnées privées, conversations clients identifiables, mots de passe, documents internes confidentiels ou données sensibles. Utilisez uniquement des informations publiques ou des briefs commerciaux non confidentiels. Le paramètre `store: false` ne doit pas être interprété comme une garantie contre l'utilisation des données pour l'amélioration des produits.

Le Niger figure dans la liste officielle des régions prises en charge par Google AI Studio et Gemini API, mais l'accès gratuit reste soumis à l'éligibilité et aux quotas du projet Google concerné. Si le niveau gratuit n'est pas disponible, ne liez pas de moyen de paiement et laissez la génération désactivée.

## Routes
- `GET /health` — état technique minimal.
- `GET /api/agents` — agents (authentification requise).
- `GET /api/tasks` — file de tâches.
- `POST /api/tasks` — créer une tâche : `{ "title": "...", "description": "...", "agentId": "content" }`.
- `POST /api/tasks/:id/run` — générer un brouillon avec l'agent.
- `POST /api/tasks/:id/decision` — valider/rejeter un brouillon : `{ "decision": "approved", "note": "..." }`.

Toute route `/api/*` exige `Authorization: Bearer <ADMIN_TOKEN>`.

## Limites
- Pas de connexion aux commentaires ou messages privés Facebook/TikTok.
- Pas de publication ni de programmation automatique.
- Une interface de pilotage est disponible dans `worker/public/index.html` et sera servie à `/dashboard` après déploiement. Elle n'est pas encore en ligne.
- La clé Gemini et le jeton admin doivent être configurés comme secrets Cloudflare avant toute exécution.
- Les quotas gratuits et l'éligibilité de Google AI Studio doivent être vérifiés sur le compte avant usage réel.
