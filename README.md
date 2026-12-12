English | [Українська](README.ua.md)

# Leopolis SV Auto

Website with a car catalog and an admin panel for a used-car lot in Lviv, Ukraine.
This repository is public as a demonstration of the project. It is under active development.

## Status

Early development. The local environment, the CMS, the database and the data model
(brands, models, cars, site settings) are set up. The public catalog (home page, filtered car list) and the full car page
(gallery, messengers, similar cars, SEO) are built, as are the lead forms
(question about a car, sell your car) with Telegram notifications; deployment is not.

## Tech stack

- [Next.js](https://nextjs.org/) (App Router, TypeScript)
- [Payload CMS](https://payloadcms.com/) 3 (admin panel runs inside the same app)
- PostgreSQL 17 (local development in Docker Compose)

Planned: Cloudflare R2 for photos, VPS deployment with Docker, preview deployments on Vercel.

## Planned features

- Car catalog with filters and a page for each car
- Admin panel for adding, editing and deactivating cars
- Inactive cars are removed automatically after 7 days
- Prices stored in USD and shown in other currencies by the National Bank of Ukraine rate
- VIN validation (17 characters, without the letters I, O, Q)

## Run locally

Requirements: Git, Docker Desktop, and Node.js supported by Payload
(22.23.5+, 24.22.3+ or 26.13.1+).

```bash
git clone https://github.com/danhalkvk/Leopolis-SV-Auto.git
cd Leopolis-SV-Auto
cp .env.example .env
```

Open `.env` and replace every `change-me` value:

- `POSTGRES_PASSWORD`: generate with `openssl rand -hex 16`
- `PAYLOAD_SECRET`: generate with `openssl rand -hex 32`
- `DATABASE_URL`: use the same password, for example
  `postgres://leoauto:<your-password>@127.0.0.1:5432/leoauto`

Start the database and the app:

```bash
docker compose -f docker-compose.dev.yml up -d
npm install
npm run dev
```

Open <http://localhost:3000/admin> and create the first admin user.

Stop the database when you are done (the data is kept):

```bash
docker compose -f docker-compose.dev.yml stop
```

## Tests

Integration tests use the Payload Local API on a real PostgreSQL database.
Use a separate database so your development data is never touched:

```bash
docker exec leoauto-db createdb -U leoauto leoauto_test
DATABASE_URL=postgres://leoauto:<your-password>@127.0.0.1:5432/leoauto_test npm run test:int
```

Unit tests (formatting, currency, catalog filters) need no database: `npm run test:unit`.

## Project structure

- `src/` is the application: Next.js app, Payload configuration and collections
- `docker-compose.dev.yml` is the local PostgreSQL database
- `src/content/site.ts` holds all site texts and photos in one place (placeholders until the real ones arrive)
- `tests/unit/` are unit tests, `tests/int/` are integration tests that run against a real PostgreSQL database
- `.env.example` lists the required environment variables (copy it to `.env`, never commit `.env`)

## Roadmap

- [x] Local environment: Next.js, Payload CMS, PostgreSQL in Docker
- [x] Collections: brands, models, cars; globals: site settings, about page
- [x] Photo storage: WebP sizes, optional Cloudflare R2
- [x] Car lifecycle: automatic removal of inactive cars after 7 days
- [x] Public catalog: home page, filters, sorting, pagination (texts and photos are placeholders)
- [x] Full car page: gallery, VIN copy, messengers, similar cars, SEO, redirect of removed cars
- [x] Lead forms (questions, sell your car): anti-spam (honeypot, rate limit, Cloudflare Turnstile), Telegram notifications
- [ ] Deployment

## License

The source code is released under the [MIT License](LICENSE).
The logo, texts and photos of the business are not part of the license and belong to their respective owners.
