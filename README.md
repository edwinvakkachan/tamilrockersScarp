# Tamilrockers scraper

A Node.js scraper that collects Malayalam movie forum links, extracts magnet links, stores them in PostgreSQL, and adds recent magnets to qBittorrent.

## Requirements

- Node.js 20 or newer
- PostgreSQL
- qBittorrent Web UI enabled and reachable from this app
- Home Assistant webhooks (used for success and error notifications)

## Configuration

Copy `.env.example` to `.env` and set the connection details:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `QBITIP` | qBittorrent Web UI base URL |
| `QBITUSER` | qBittorrent username |
| `QBITPASS` | qBittorrent password |
| `HA_WEBHOOK_URL` | Home Assistant success webhook URL |
| `HA_WEBHOOKERROR_URL` | Home Assistant error webhook URL |

The application creates the `magnets`, `settings`, and `processed_links` tables when it starts. The database user needs permission to create and update these tables. The scraper domain is stored in the `settings` table under `current_domain`.

## Run locally

```sh
npm install
npm start
```

## Run with Docker Compose

```sh
docker compose up --build
```

The process runs one scraping cycle and exits. It checks the configured domain, skips previously processed links, saves discovered magnets, and submits magnets from the last three hours to qBittorrent.
