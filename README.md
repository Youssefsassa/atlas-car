# Atlas Car — gestion d'agence de location de voitures

Application web pour une agence de location au Maroc (B2C et B2B), en **français et en arabe** (affichage de droite à gauche).

> Version 1 : démonstration complète. Les données sont fictives et enregistrées dans le navigateur (localStorage). Il n'y a pas encore de serveur, de comptes utilisateurs ni de base de données partagée.

## Modules

| Module | Ce qu'il fait |
|---|---|
| Tableau de bord | Départs et retours du jour, taux d'occupation, encaissements, impayés, alertes |
| Planning | Calendrier de la flotte sur 21 jours, réservation en un clic sur une case libre |
| Réservations | Création avec contrôle de disponibilité, options, remise, caution, calcul du total |
| Départ / Retour | Kilométrage, carburant, état du véhicule, caution, jours de retard facturés automatiquement |
| Contrats | Contrat de location imprimable, créé à chaque départ |
| Flotte | Fiches véhicules, assurance / vignette / visite technique, vidange, rentabilité par voiture |
| Clients | Particuliers, entreprises (ICE, plafond de crédit, délai de paiement, conducteurs), liste noire |
| Factures | TVA 20 %, HT / TTC, facture groupée mensuelle B2B, relance WhatsApp, export CSV comptable |
| Paiements | Espèces, carte, chèque, virement, acomptes, cautions détenues |
| Entretien et dépenses | Historique des coûts par véhicule, échéances à venir |
| Amendes | Rattachement automatique au client qui avait la voiture, refacturation |
| WhatsApp | Boutons d'envoi partout (confirmation, rappel de départ, rappel de retour, relance de facture, remerciement), dans la langue du client |
| Comptes et rôles | Gérant, responsable d'agence, agent de comptoir, comptable ; droits modifiables rôle par rôle |
| Paramètres | Logo, couleur, langue, options et tarifs, lieux de remise, numérotation, conditions du contrat, modèles de messages, sauvegarde |

## Portails clients

| Portail | Lien | Pour qui |
|---|---|---|
| Réservation en ligne | `…/#portail` | Particuliers : dates, voitures disponibles, demande de réservation, suivi |
| Espace entreprise | `…/#espace-pro` | Sociétés clientes : locations, factures, solde, demande de véhicule (code d'accès de démonstration : `1234`) |

Les demandes arrivent dans le tableau de bord de l'agence, qui les confirme ou les refuse.

> Dans cette version sans serveur, portail et back-office partagent les données du même navigateur : une demande faite sur un téléphone n'apparaît pas sur un autre appareil.

## Comptes de démonstration

Quatre comptes sont créés (un par rôle). Le code PIN de chacun est `0000`.

> Le code PIN de cette version est vérifié dans le navigateur : il sépare les rôles pour la démonstration, mais ce n'est pas une sécurité réelle. Les vrais mots de passe arrivent avec le serveur (étape suivante).

## Lancer en local

Aucune installation ni compilation. Servez simplement le dossier :

```bash
python3 -m http.server 8000
# puis ouvrez http://localhost:8000
```

## Mettre en ligne avec GitHub Pages

1. Dans le dépôt GitHub : **Settings → Pages**.
2. Source : **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Le site est publié à `https://<utilisateur>.github.io/<depot>/`.

## Structure

```
index.html          page unique
css/app.css         système de design (couleurs, typographie, composants, RTL, mobile)
js/i18n.js          tous les textes : [français, arabe]
js/store.js         données, règles métier, données de démonstration
js/ui.js            composants partagés (modales, formulaires, tableaux, icônes)
js/views-ops.js     tableau de bord, planning, réservations, départs/retours, contrats
js/views-assets.js  flotte, clients, entretien, amendes
js/views-money.js   factures, paiements, paramètres
js/app.js           navigation et recherche globale
```

## Étape suivante

Remplacer `js/store.js` par une API et une base de données (comptes utilisateurs et rôles, sauvegarde centralisée, accès multi-postes), puis brancher WhatsApp, le paiement en ligne et la facturation électronique.
