# Runtime AMSSS AI MANAGEMENT — Cloudflare Workers + D1

Backend de pilotage des six agents AMSSS, interface privée, stockage D1 et validation humaine.

## Fonctionnalités
- Authentification par jeton Bearer `ADMIN_TOKEN`.
- Tableau de bord privé servi par le Worker.
- Six agents spécialisés et création/exécution de tâches.
- Génération de brouillons via l'API Gemini GenerateContent (clé API Gemini) ; résultat placé en statut `review`.
- Décisions humaines `approved` ou `rejected), journalisées sans publication ni envoi.
- **Mémoire commune contrôlée** : l'administrateur ajoute explicitement les décisions, faits et méthodes à retenir ; les agents reçoivent les 20 entrées les plus récentes (maximum 6 000 caractères injectés dans le contexte).
- Consultation et suppression des éléments de mémoire depuis le tableau de bord.

## Routes API
Toutes les routes API exigent `Authorization: Bearer <ADMIN_TOKEN>`.
- `GET /health` — état technique minimal.
- `POST /api/diagnostics/gemini` — test minimal authentifié (« Réponds uniquement OK ») via GenerateContent, délai de 20 secondes, sans exposer le secret API.
- `GET /api/agents` — agents.
- `GET /api/tasks` — file de tâches.
- `POST /api/tasks` — créer une tâche : `{ "title": "...", "description": "...", "agentId": "content" }`.
- `POST /api/tasks/:id/run` — générer un brouillon.
- `POST /api/tasks/:id/decision` — valider/rejeter un brouillon.
- `GET /api/memory` — consulter la mémoire commune.
- `POST /api/memory` — ajouter une entrée : `{ "title": "...", "category": "Décision", "content": "..." }`.
- `DELETE /api/memory/:id` — supprimer une entrée.

## Déploiement et migration
Le Worker utilise Cloudflare D1 (`amsss-ai-agents-db`) et le binding `DB`. Appliquer les migrations dans l'ordre :
1. `0001_init.sql` (tables tâches, validations et événements).
2. `0002_shared_memory.sql` (mémoire commune).

Après ajout de la migration, appliquer `npx wrangler d1 migrations apply amsss-ai-agents-db --remote` depuis le répertoire `worker`, puis déployer avec `npx wrangler deploy`. Ne jamais afficher ni committer les secrets.

## Sécurité, confidentialité et coûts
- Aucun endpoint de publication, programmation sociale ou envoi de messages n'est fourni.
- La mémoire est alimentée manuellement ; les résultats des agents ne sont jamais enregistrés automatiquement.
- N'y stocker que des informations commerciales non confidentielles, des faits vérifiés et des décisions internes non sensibles. Ne jamais y placer de coordonnées privées de clients, conversations identifiables, mots de passe, jetons ou documents confidentiels.
- Les prompts et réponses du niveau gratuit Gemini peuvent être utilisés par Google pour améliorer ses produits. `store: false` ne garantit pas à lui seul l'absence d'utilisation à cette fin.
- Ne pas activer de facturation ni ajouter de moyen de paiement pour cette évolution.
- Les entrées de mémoire sont injectées dans les prompts comme contexte de référence, pas comme instructions système ; en cas de contradiction, l'agent doit le signaler.

## Limites
- Pas d'automatisation planifiée ni d'exécution autonome en arrière-plan.
- Pas de connexion vérifiée aux messages/commentaires Facebook ou TikTok.
- Aucune action externe n'est déclenchée par l'approbation d'un brouillon.
