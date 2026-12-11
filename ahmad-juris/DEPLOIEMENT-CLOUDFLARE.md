# Déployer AHMAD JURIS sur Cloudflare Pages

Le site est un site HTML statique : aucune compilation ni base de données n'est nécessaire.

1. Ouvrir https://dash.cloudflare.com/ et se connecter.
2. Aller dans **Workers & Pages** puis **Create application** / **Pages**.
3. Choisir **Connect to Git** et autoriser Cloudflare à accéder à GitHub si demandé.
4. Sélectionner le dépôt **abdouramanemahamadou618-maker/amsss-technological-innovation**.
5. Dans les paramètres de compilation :
   - Framework preset : **None**
   - Root directory (advanced) : **ahmad-juris**
   - Build command : laisser vide (site HTML statique)
   - Build output directory : **.**
6. Lancer **Save and Deploy**.

Cloudflare attribuera une adresse en `.pages.dev`. Le nom `ahmad-juris.pages.dev` peut être demandé s'il est disponible, mais il n'est pas garanti avant vérification.

Important : le site AMSSS situé à la racine du dépôt n'est pas modifié. Le site AHMAD JURIS est isolé dans le dossier `ahmad-juris/`.

Après publication, ouvrir l'adresse `.pages.dev` et tester les liens WhatsApp, téléphone et e-mail sur mobile.
