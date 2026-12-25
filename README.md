# ihcen beauty

Site de la boutique ihcen beauty, en version statique pour GitHub Pages (converti depuis WordPress / WooCommerce).

Adresse : https://renolix.github.io/ihcenbeautynew.github.io/

## Fonctionnement des commandes

GitHub Pages n'a pas de serveur. Le panier est gardé dans le navigateur de la cliente, et la commande est envoyée par WhatsApp (ou par e-mail) avec les produits, l'adresse, les frais de livraison et le total. Aucune commande n'est enregistrée sur le site.

## Modifier le site

| Quoi | Où |
| --- | --- |
| Numéro WhatsApp, téléphone, e-mail des commandes | `assets/shop-data.js` |
| Tarifs de livraison par wilaya | `assets/shop-data.js`, partie `livraison` |
| Prix d'un produit | `assets/shop-data.js` **et** les pages où le prix est affiché (accueil, boutique, contact, catégorie, fiches produit) |
| Mettre un produit en rupture | `assets/shop-data.js`, `"stock": false` (il ne peut plus être commandé) |
| Panier, commande, recherche | `assets/shop.js` |

## Nom de domaine

Les liens sont relatifs, le site fonctionne donc aussi avec un domaine personnalisé. Pensez alors à remplacer l'ancienne adresse dans les balises `canonical` des pages.
