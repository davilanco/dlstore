# Davilanco Store

A production-oriented Nigerian e-commerce storefront.

## Project structure

- `index.html`, account, product, cart, checkout and payment pages at the root.
- `dashboard/`, `seller/`, and `admin/` for role-specific experiences.
- `css/style.css` and `js/script.js` are the only shared frontend stylesheet and script.
- `functions/` contains the Cloudflare Pages API and shared backend modules.
- `migrations/` contains additive D1 schema migrations.
- `docs/` contains implementation notes and operational documentation.

## Current implementation phase

The first phase recreates the storefront and existing Pages API locally in this repository. A later phase will move frontend API calls to the central API domain. Do not configure the central API in this phase.

## Safety

Never commit secrets, credentials, production tokens, or local environment files. Preserve existing D1 data; use additive migrations only.
