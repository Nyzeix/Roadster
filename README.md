# Roadster

Roadster propose des balades automobiles en boucle dans les Yvelines et les départements voisins. L’application fonctionne dans Home Assistant OS avec Ingress, sans compte supplémentaire, calendrier, clé API ou accès à Home Assistant Core.

## Installer sur Home Assistant OS

Le dépôt est privé. Le parcours d’installation local évite d’inscrire un jeton GitHub dans Home Assistant.

1. Télécharge les sources du dépôt depuis ton compte GitHub ou récupère l’archive locale préparée pour ton installation.
2. Décompresse l’archive et copie le dossier **roadster** dans le répertoire des applications locales de Home Assistant OS. La documentation actuelle nomme ce répertoire `local_apps`, accessible par Samba ou Terminal & SSH. Vérifie le partage proposé sur ton installation. Le fichier `config.yaml` doit être directement dans `local_apps/roadster/`.
3. Ouvre **Paramètres → Applications → Boutique d’applications → ⋮ → Rechercher des mises à jour**. Actualise la page puis ouvre **Roadster** dans les applications locales.
4. Installe l’application, démarre-la puis active **Afficher dans la barre latérale**. La première installation construit l’image et requiert Internet.
5. Ouvre Roadster et choisis la commune de départ. Le calcul peut prendre plusieurs dizaines de secondes. Une archive personnalisée peut déjà contenir une sélection initiale.

Après installation, vérifie les journaux de Roadster, le chargement des cartes et la météo. Ajoute une boucle aux favoris, redémarre l’application et vérifie que la trace GPX est toujours disponible dans **Mon carnet**.

[Guide officiel des applications locales](https://contributors.home-assistant.io/apps/first-app/) · [Fonctionnement d’Ingress](https://contributors.home-assistant.io/apps/guides/ingress/)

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

Les collections partagent une seule sauvegarde locale dans `/data/roadster.json.gz`. Le serveur écrit un fichier temporaire avant le remplacement. Conserve une sauvegarde Home Assistant incluant Roadster avant toute mise à jour. Pour une nouvelle version, garde le même dossier et le même slug, augmente la version du manifeste puis relance la recherche de mises à jour. Une désinstallation risque d’effacer les favoris.

- `routes.py` propose des lieux, mesure les segments IGN et compare les tracés.
- `weather.py` calcule les créneaux de jour en heure de Paris.
- `server.py` gère les collections, l’API, le GPX et la persistance.
- `app/web/` contient le client, Leaflet et les polices embarquées.

[Sources des données et du visuel](docs/sources.md)
