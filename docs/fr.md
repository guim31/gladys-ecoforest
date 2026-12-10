# Ecoforest

Connectez votre poêle ou insert à granulés **Ecoforest** à Gladys, par son module Wi-Fi sur votre
réseau local, comme le fait l'appli Ecoforest Home : sans cloud.

> **Développée sans le matériel : vos retours sont les bienvenus.** L'intégration dialogue avec le
> module comme la bibliothèque `pyecoforest` et l'intégration Home Assistant, et elle est testée
> contre un module simulé construit à partir des réponses d'un vrai Cordoba Glass. Dites-nous sur
> le forum Gladys comment elle se comporte avec le vôtre.

## Ce que vous obtenez

Un appareil par poêle :

- **marche/arrêt** du poêle ;
- **niveau de puissance** (1 à 9) et **température de consigne**, la consigne que suit le poêle
  selon son mode de fonctionnement ;
- **température ambiante**, **température des fumées**, température de la sonde NTC et de la
  carte électronique ;
- **état** : éteint, allumage, préchauffage, en chauffe, extinction, veille, alarme ;
- **mode de fonctionnement** (puissance, température, secours) et **alarme** (plus de granulés,
  dépression d'air, surchauffe de la carte, ou le code d'une autre alarme) ;
- dépression d'air, heures de fonctionnement, nombre d'allumages, en ligne ou non.

## Prérequis

- Gladys 5.2.0 ou plus récent.
- Un poêle Ecoforest avec son module Wi-Fi (celui qu'utilise l'appli Ecoforest Home), sur le même
  réseau local que Gladys, avec une **adresse IP fixe** (réservation DHCP dans votre box).
- Son **numéro de série** et les **8 premiers caractères de son mot de passe Wi-Fi**, tous deux
  inscrits sur l'étiquette du module.

## Configuration

| Réglage                            | Ce qu'il faut saisir                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| Adresse du poêle                   | L'adresse IP du module, ex. `192.0.2.10`. HTTPS et port 8000 par défaut.         |
| Identifiant (numéro de série)      | Le numéro de série du poêle.                                                     |
| Mot de passe                       | Les 8 premiers caractères du mot de passe Wi-Fi de l'étiquette.                  |
| Intervalle de rafraîchissement     | De 10 s à 1 min (30 s par défaut). Chaque lecture fait trois requêtes au module. |
| Autoriser les commandes            | Désactivé par défaut : voir plus bas.                                            |
| Langue des noms de fonctionnalités | Noms donnés aux fonctionnalités d'un nouveau poêle, et langue de ses textes.     |

Enregistrez, puis utilisez **Tester la connexion** : elle affiche le modèle et le numéro de série
du poêle, ou la raison pour laquelle il ne répond pas. Le poêle apparaît ensuite dans l'onglet
**Découverte** : ajoutez-le.

## Commandes

Tant que **Autoriser les commandes** est désactivé, Gladys ne fait que lire le poêle : marche/arrêt,
niveau de puissance et température de consigne refusent tout changement, en rouge. Une fois
activé, ils se règlent depuis l'appareil, le widget et les scènes. Les commandes génériques d'interrupteurs du cœur (« allumer/éteindre les
interrupteurs » dans une scène ou dans le chat) atteignent alors aussi le poêle. Le widget demande
confirmation avant d'allumer ou d'éteindre. Une commande n'est pas envoyée si le module reste occupé
par une autre requête : réessayez quelques secondes plus tard.

Un poêle à granulés n'est pas une lampe : l'allumer demande un brûleur propre et des granulés dans
le réservoir, et personne n'est peut-être là pour le surveiller. N'autorisez les commandes que si
vous acceptez qu'une scène, ou un appui malheureux, allume ou éteigne le poêle.

Le niveau de puissance va de 1 à 9, la température de consigne de 5 à 35 °C (arrondie au demi-degré ;
degrés entiers seulement depuis le formulaire du widget).
Le poêle ne suit que la consigne de son mode actuel, choisi sur le poêle ou dans l'appli Ecoforest.

## Scènes

Déclencheurs :

- **Ecoforest : alarme** : le poêle a déclenché une alarme. Filtre par poêle et par type d'alarme
  (plus de granulés, dépression d'air, surchauffe de la carte, autre). Variables : nom du poêle,
  alarme, code d'alarme.
- **Ecoforest : changement d'état** : le poêle est passé dans un autre état. Filtre par poêle et
  par nouvel état, par exemple « en chauffe » pour savoir que la pièce va se réchauffer, « éteint »
  ou « veille ». Variables : nom du poêle, nouvel état.

Aucun ne se déclenche au démarrage de l'intégration, ni quand le poêle revient après avoir été
injoignable : un poêle déjà en alarme au démarrage n'envoie pas d'événement.

Action **Commande du poêle Ecoforest** (demande « Autoriser les commandes ») : allumer, en réglant
d'abord le niveau de puissance si besoin, ou éteindre (le niveau est alors ignoré). Elle échoue en rouge si le poêle refuse ou ne
répond pas.

## Tableau de bord

Le widget **Ecoforest** affiche la température ambiante, la consigne du mode actuel (niveau de
puissance ou température de consigne), la température des fumées, puis l'état, le mode et
l'alarme. Avec les commandes autorisées, il ajoute **Allumer**, **Éteindre** et un bouton qui
ouvre un formulaire pour la consigne. Le réglage **Masquer** retire le bloc d'état, les boutons
marche/arrêt ou le bouton de consigne.

## Limites

- Développée sans le matériel : seules les réponses du Cordoba Glass sont connues avec certitude.
  Un autre modèle peut nommer ou coder ses valeurs autrement ; dites-le-nous.
- Les programmations du poêle, le choix du mode de fonctionnement et les cycles de nettoyage
  restent dans l'appli Ecoforest.
- Le module sert un certificat auto-signé, accepté tel quel (comme le font l'appli Ecoforest et
  Home Assistant) : utilisez-le sur un réseau de confiance.
- Un seul poêle par intégration.
- Le module gère mal plusieurs clients à la fois : un intervalle très court peut ralentir l'appli
  Ecoforest.

## Dépannage

- **Ne répond pas** : vérifiez l'adresse, que Gladys et le poêle sont sur le même réseau, et que le
  module répond dans l'appli Ecoforest Home. Si vous avez changé le port, indiquez-le, ex.
  `192.0.2.10:8000`.
- **Identification refusée** : l'identifiant est le numéro de série, le mot de passe les 8 premiers
  caractères du mot de passe Wi-Fi, tous deux sur l'étiquette du module.
- **Pas un poêle Ecoforest** : un autre appareil répond à cette adresse.
- **Injoignable** dans l'état : le poêle ne répond pas (un poêle qui répondait a d'abord droit à une
  seconde chance) ; ses dernières valeurs restent.
- Journaux : réglez `LOG_LEVEL=debug` pour voir chaque lecture.

## Crédits

Construite sur ce que [pyecoforest](https://github.com/pjanuario/pyecoforest) (Pedro Januário, MIT)
a appris du module, tel que l'utilise l'intégration Home Assistant `ecoforest` (Apache 2.0).
Sans lien avec Ecoforest.
