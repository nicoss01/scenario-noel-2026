# Scénario Noël 2026

Application de coordination en temps réel pour le scénario de Noël.

## Stack
- Node.js + Express
- Socket.io (temps réel)
- SQLite (persistance)
- Docker + Docker Compose

## Déploiement local

```bash
docker compose up -d --build
```

Accessible sur http://localhost:3000

## Déploiement sur Dokploy

1. Créer un dépôt GitHub privé avec ce contenu
2. Dans Dokploy : New Project → Compose
3. Connecter le dépôt GitHub
4. Déployer

Le volume `./data` conserve la base SQLite entre les redémarrages.

## Structure
- `server.js` : API + WebSocket + SQLite
- `public/index.html` : frontend
- `data/` : base de données (persistante)

## Réinitialisation
Bouton en bas de l’application ou :

```bash
curl -X POST http://localhost:3000/api/reset
```
