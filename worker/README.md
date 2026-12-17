# Runtime AMSSS AI MANAGEMENT — Cloudflare Workers + D1

Cette version prépare un backend léger, une interface de pilotage, le stockage des tâches et la validation humaine. **Elle n'est pas déployée en production.** La base D1 `amsss-ai-agents-db` a été créée sur le forfait Cloudflare Free ; aucun Worker n'a encore été déployé et aucun secret n'est enregistré dans le dépôt.

## Fonctionnalités préparées

Le tableau de bord sera servi sur `/dashboard` après déploiement du Worker.
- Authentification par jeton Bearer `ADMIN_TOKEN`.
- Liste des six agents.
- Création et consultation des tâches dans D1.
- Génération de brouillons via Gemini API lorsque `GEMINI_API_KEY` est configurée.
- Passage systématique en statut `review` après génération
- .
- Décision humaine `approved` ou `rejected`, journalisée dans D1.
- Aucun endpoint de publication ou d'envoi de messages : les validations n'exécutent aucune action externe.

## État de l'infrastructure

- Base D1 : `amsss-ai-agents-db` (forfait Free).
- Identifiant D1 configuré dans `wrangler.jsonc`.
- Binding applicatif prévu : `DB`.
- Migration SQL présente dans `migrations/0001_init.sql`, mais **pas encore appliquée**.
- Worker non créé/configuré dans Cloudflare et non déployé.
- Secrets `ADMIN_TOKEN` et `GEMINI_API_KEY` non configurés.

## Étapes restantes avant tout déploiement

1. Vérifier/appliquer la migration D1 : `npx wrangler d1 migrations apply amsss-ai-agents-db --remote`.
2. Créer/configurer le Worker `amsss-ai-management` et son binding D1 `DB`.
3. Définir les secrets Worker depuis un terminal sécurisé :
   - `npx wrangler secret put ADMIN_TOKEN`
   - `npx wrangler secret put GEMINI_API_KEY`
4. Vérifier l'éligibilité et les quotas gratuits Gemini. Ne pas associer de moyen de paiement ni activer de facturation.
5. Tester en environnement de prévisualisation, faire valider le tableau de bord, puis seulement envisager un déploiement après autorisation explicite.

Ne jamais mettre les valeurs des secrets dans ce dépôt, dans un fichier JSON ou dans un message public. L'URL d'origine autorisée est limitée au site AMSSS ; adapter `ALLOWED_ORIGIN` uniquement si une interface officielle différente est validée.

## IA, coût et confidentialité

Le modèle par défaut est `gemini-3.8-flash`. L'accès gratuit dépend de l'éligibilité et des quotas du projet Google concerné. Si le niveau gratuit n'est pas disponible, laisser la génération désactivée plutôt que d'activer la facturation.

Le niveau gratuit de Gemini peut utiliser les prompts et réponses pour améliorer les produits Google. Ne transmettez donc jamais à ce modèle des coordonnées privées, conversations clients identifiables, mots de passe, documents internes confidentiels ou données sensibles. Utilisez uniquement des informations publiques ou des briefs commerciaux non confidentiels. Le paramètre `store: false` ne garantit pas à lui seul que les données ne seront pas utilisées pour l'amélioration des produits.

## Routes prévues

- `GET /health` — état technique minimal.
- `GET /api/agents` — agents (authentification requise).
- `GET /api/tasks` — file de tâches.
- `POST /api/tasks` — créer une tâche : `{ "title": "...", "description": "...", "agentId": "content" }`.
- `POST /api/tasks/:id/run` — générer un brouillon avec l'agent.
- `POST /api/tasks/:id/decision` — valider/rejeter un brouillon : `{ "decision": "approved", "note": "..." }`.

Toute route `/api/*` exige `Authorization: Bearer <ADMIN_TOKEN>`.

## Limites actuelles

- Pas de connexion vérifiée aux commentaires ou messages privés Facebook/TikTok.
- Pas de publication ni de programmation automatique.
- Le tableau de bord de `worker/public/index.html` n'est pas encore en ligne.
- Les quotas gratuits et l'éligibilité de Google AI Studio doivent être vérifiés avant usage réel.
