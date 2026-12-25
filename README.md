# ihcen beauty

Boutique ihcen beauty sur GitHub Pages, avec son admin et ses comptes clientes sur Firebase (projet `ihcen-beauty`, offre gratuite).

| | Adresse |
| --- | --- |
| Boutique | https://renolix.github.io/ihcenbeautynew.github.io/ |
| Admin | https://renolix.github.io/ihcenbeautynew.github.io/admin/ |

## Tout se modifie dans l'admin

| Quoi | Page de l'admin |
| --- | --- |
| Commandes, suivi, fichier d'importation Yalidine | Commandes |
| Clientes qui ont laissé leur numéro sans valider | Paniers abandonnés |
| Comptes clientes et historique d'achat | Clientes |
| Formulaire de contact et newsletter | Messages |
| Produits, prix, photos, stock, catégories, marques | Produits, Stock, Catégories, Marques |
| Tarifs de livraison des 58 wilayas | Livraison |
| Textes et photos des pages | Textes et photos |
| Téléphone, WhatsApp, e-mail, réseaux sociaux | Coordonnées |
| Accès des employés | Équipe |

Les changements apparaissent sur le site sans rien republier.

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `public/` | Pages du site (converties depuis WordPress), servies telles quelles |
| `public/assets/shop.js` | Panier, commande, recherche, affichage du catalogue |
| `src/shop/` | Lien entre la boutique et Firebase, comptes clientes |
| `src/admin/`, `admin/` | Admin (React) |
| `src/seed.json` | Catalogue de départ, copié dans la base au premier lancement |
| `src/firebase-config.js` | Clé publique du projet Firebase |
| `firestore.rules` | Règles de sécurité de la base |

Si la base ne répond pas, la boutique garde ses données de départ et la commande part par WhatsApp.

## Publier

Chaque envoi sur `main` publie le site tout seul (`.github/workflows/deploy.yml`). Les règles de sécurité se publient avec `firebase deploy --only firestore:rules --project ihcen-beauty`.

## Nom de domaine

Les liens sont relatifs, le site fonctionne donc aussi avec un domaine personnalisé. Pensez alors à remplacer l'ancienne adresse dans les balises `canonical` des pages.
