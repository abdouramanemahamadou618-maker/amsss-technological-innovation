# AMSSS AI MANAGEMENT

Version initiale : **0.1.0**  
Organisation : **AMSSS TECHNOLOGICAL INNOVATION**  
Réseaux ciblés : Facebook et TikTok  
Fuseau : Africa/Niamey

## Équipe d'agents définie

1. **AMSSS Coordinator** — répartit les tâches et contrôle les validations.
2. **Strategy & Planning** — stratégie marketing, audience et calendrier éditorial.
3. **Content Studio** — publications, scripts vidéo, accroches et appels à l'action.
4. **Publishing Planner** — prépare les publications et propositions de programmation Metricool.
5. **Community Assistant** — classe les messages/commentaires fournis et prépare des réponses.
6. **Performance Analyst** — analyse les statistiques disponibles et propose des améliorations.

## Ce qui est déjà en place

- Définitions structurées des six agents dans `agents.json`.
- Routeur local sans dépendance dans `orchestrator.mjs`.
- Règles de validation humaine avant publication, dépense, suppression ou réponse sensible.
- Configuration de marque : AMSSS TECHNOLOGICAL INNOVATION, Niamey, Africa/Niamey.
- Les comptes Facebook et TikTok sont reliés à la marque Metricool `amsss.tech`.

## Tester le routeur

Avec Node.js 18 ou supérieur :

```bash
node ai-management/orchestrator.mjs
node ai-management/orchestrator.mjs "Prépare une campagne pour présenter nos services"
node ai-management/orchestrator.mjs "Analyse les performances TikTok"
```

## Limites connues — à ne pas masquer

Cette version est le **socle logiciel et la définition de l'équipe**, pas encore un service autonome hébergé. Elle ne publie rien toute seule.

La connexion Metricool confirmée donne accès à la préparation/programmation de contenus et à certaines données analytiques via les fonctions disponibles. Aucun outil de lecture des commentaires/messages ni de réponse directe n'a été confirmé dans les capacités actuellement connectées. L'agent Community fonctionne donc en mode brouillon à partir des messages qui lui sont transmis, jusqu'à ce qu'une intégration compatible soit validée.

## Prochaines étapes

- Vérifier les fonctions de programmation et les métriques réellement disponibles.
- Construire un calendrier éditorial initial et des brouillons adaptés à Facebook et TikTok.
- Ajouter une interface de validation humaine.
- Choisir et déployer un hébergement gratuit compatible, après vérification des quotas et des secrets nécessaires.
- Connecter les interactions communautaires uniquement via une API/connexion officiellement autorisée.

## Sécurité et budget

- Aucun secret, jeton ou mot de passe ne doit être enregistré dans Git.
- Aucun service payant ne doit être activé sans accord explicite.
- Aucun projet Supabase existant ne doit être modifié pour cette version.
- Aucun contenu ne doit être publié sans validation humaine explicite.
