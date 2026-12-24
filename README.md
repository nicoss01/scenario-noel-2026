# Scénario Noël 2026

Application de coordination en temps réel pour le scénario de Noël.

## Stack
- Node.js + Express
- Socket.io (temps réel)
- SQLite (persistance)
- Docker + Docker Compose

## Déploiement local

```bash
docker compose -f docker-compose.local.yml up -d --build
```

Accessible sur http://localhost:3000

## Déploiement sur Dokploy

1. Dans Dokploy : New Project → Compose
2. Connecter le dépôt GitHub
3. Laisser le Compose Path sur `./docker-compose.yml`
4. Désactiver **Isolated Deployments** (sinon Dokploy crée un nouveau réseau Docker)
5. Dans l’onglet Domains, ajouter un domaine vers le service `noel`, port `3000`
6. Déployer

`docker-compose.yml` réutilise le réseau `dokploy-network` déjà présent. Il ne crée pas de réseau `*_default`, ce qui évite l’erreur `all predefined address pools have been fully subnetted`.

Le volume nommé `noel-data` conserve la base SQLite entre les redéploiements. Un bind mount `./data` serait vidé à chaque clone Git de Dokploy.

## Structure
- `server.js` : API + WebSocket + SQLite
- `public/index.html` : frontend
- `data/` : base de données locale (persistante)

## Réinitialisation
Bouton en bas de l’application ou :

```bash
curl -X POST http://localhost:3000/api/reset
```
