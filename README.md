# Roadster

Roadster propose des balades automobiles en boucle dans les Yvelines et les départements voisins. L’application fonctionne dans Home Assistant OS avec Ingress, sans compte supplémentaire, calendrier, clé API ou accès à Home Assistant Core.

## Installer sur Home Assistant OS

[![Ajouter le dépôt Roadster à Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNyzeix%2FRoadster)

1. Clique sur le bouton ci-dessus et confirme l’ajout du dépôt. Pour le faire manuellement, ouvre **Paramètres → Applications → Installer une application → ⋮ → Dépôts**, colle `https://github.com/Nyzeix/Roadster` puis clique sur **Ajouter**.
2. Cherche **Roadster**, ouvre sa fiche et clique sur **Installer**. Home Assistant choisit l’image adaptée au système, ARM64 ou AMD64. Aucun jeton GitHub n’est nécessaire.
3. Clique sur **Démarrer**, active **Afficher dans la barre latérale** si tu le souhaites, puis ouvre l’interface web.
4. Dans **Mon départ**, sélectionne ta commune dans la liste et clique sur **Trouver mes boucles**. Le premier calcul peut prendre plusieurs dizaines de secondes.

Si tu as déjà installé Roadster depuis une archive locale, conserve cette installation et sauvegarde-la avant de passer au dépôt. Les deux installations ont des espaces de données distincts. Les favoris et l’historique ne sont pas transférés automatiquement.

[Ajouter un dépôt à Home Assistant](https://contributors.home-assistant.io/apps/guides/repository/) · [Fonctionnement d’Ingress](https://contributors.home-assistant.io/apps/guides/ingress/)

## Utilisation

Le [guide de l’application](roadster/DOCS.md) décrit les créneaux, la génération des boucles, les pauses, les favoris et les limites des données.

## Lancer sur un ordinateur

Python 3.12 ou 3.13 avec les données de fuseaux horaires. Le serveur de développement écoute uniquement sur la boucle locale. Exécute la commande à la racine du dépôt.

```sh
ROADSTER_LOCAL=1 ROADSTER_DATA=.local ROADSTER_PORT=8767 python3 roadster/app/server.py
```

Ouvre [Roadster en local](http://127.0.0.1:8767/). Pour arrêter le processus au premier plan, utilise Ctrl+C. N’expose pas le mode local sur le réseau. En production, le serveur accepte uniquement le proxy Ingress et ne publie aucun port hôte.

```sh
python3 -m unittest discover -s tests -v
node --check roadster/app/web/app.js
docker build -t roadster:local roadster
```

## Maintenance

Les collections partagent une seule sauvegarde locale dans `/data/roadster.json.gz`. Le serveur écrit un fichier temporaire avant le remplacement. Conserve une sauvegarde Home Assistant incluant Roadster avant toute mise à jour. Une désinstallation risque d’effacer les favoris.

- `routes.py` propose des lieux, mesure les segments IGN et compare les tracés.
- `weather.py` calcule les créneaux de jour en heure de Paris.
- `server.py` gère les collections, l’API, le GPX et la persistance.
- `app/web/` contient le client, Leaflet et les polices embarquées.

[Sources des données et du visuel](docs/sources.md)

## Publier une version

[GitHub Actions](https://github.com/Nyzeix/Roadster/actions/workflows/publish.yml) exécute les tests Python, vérifie le JavaScript puis construit et démarre les images sur deux machines Linux, ARM64 et AMD64. Les pull requests se limitent à ces contrôles.

Pour publier, augmente la version dans `VERSION` au format `majeure.mineure.correctif` et pousse sur `main`. Laisse `roadster/config.yaml` inchangé. Le workflow publie les deux images testées sous un même tag de version dans [GHCR](https://github.com/Nyzeix/Roadster/pkgs/container/roadster), ainsi que sous `latest`. Il vérifie ensuite le téléchargement anonyme et la révision des deux images avant de mettre à jour le manifeste Home Assistant. Si ce dernier contrôle échoue, vérifie la visibilité du paquet et relance les tâches en échec.
