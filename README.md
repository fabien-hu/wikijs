# Wiki.js Docker App

This repository runs Wiki.js with its own PostgreSQL database through Docker Compose.

## Stack

- Wiki.js: `ghcr.io/requarks/wiki:2`
- PostgreSQL: `postgres:18-alpine`
- Fixture runner: `node:24-alpine`

These choices follow the official Wiki.js Docker guidance for the stable 2.x image tag and PostgreSQL, plus Docker Official Image tags for PostgreSQL and Node.

## Quick Start

1. Create a local environment file:

   ```bash
   make init
   ```

2. Edit `.env` and change `POSTGRES_PASSWORD`.

3. Pull and start the stack:

   ```bash
   make pull
   make up
   ```

4. Open <http://localhost:8080> and complete the Wiki.js setup wizard.

5. In Wiki.js, create an API token from **Administration > API Access**. The fixture runner needs a token that can read and write pages.

6. Add the token to `.env`:

   ```dotenv
   WIKIJS_API_TOKEN=your-token-here
   ```

7. Generate or update the fixture pages:

   ```bash
   make fixtures
   ```

## Commands

- `make up`: start Wiki.js and PostgreSQL.
- `make stop`: stop containers without removing them.
- `make down`: stop and remove containers, keeping the database volume.
- `make logs`: follow Wiki.js logs.
- `make fixtures`: run the one-shot page fixture importer.
- `make reset`: remove containers and the database volume.

## Fixtures

Fixtures live in `fixtures/pages.json` and reference markdown files under `fixtures/content/`.

The runner uses the official Wiki.js GraphQL endpoint at `/graphql` with a bearer API token. It is rerunnable: if a page already exists for the configured locale and path, it updates the page; otherwise, it creates it.

## Official References

- Wiki.js Docker installation: <https://docs.requarks.io/install/docker>
- Wiki.js requirements: <https://docs.requarks.io/install/requirements>
- Wiki.js GraphQL API: <https://docs.requarks.io/dev/api>
- PostgreSQL Docker Official Image: <https://hub.docker.com/_/postgres>
- Node Docker Official Image: <https://hub.docker.com/_/node>
