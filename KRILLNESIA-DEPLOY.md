# Krillnesia Online - deployment

## Website
Upload the website root to GitHub Pages, including index.html, assets, and krillnesia. Keep CNAME and .nojekyll. Do not upload local backups, node_modules, .wrangler, actual wrangler.jsonc, .dev.vars, or secrets. Git ignore does not protect manual browser uploads.

## Local profile
IlyxxID.get() returns the same-origin browser profile. Load /assets/ilyxx-id.js on future applications. The existing Krillnesia profile key is reused to preserve compatibility. No external identity provider is required. This is not a recoverable cross-device account.

## Backend
From krillnesia/backend: copy wrangler.template.jsonc to wrangler.jsonc, run npm install, authenticate Wrangler, identify or create the intended D1 database, and replace the placeholder ID. Verify database identity and back up existing production data before remote migrations. Run npm test, npm run db:remote, and npm run deploy only after validation. Ensure the Cloudflare route ilyxx.dev/api/krillnesia/* is configured and the domain is proxied through Cloudflare. GitHub Pages alone does not run the backend.

## Acceptance checks
Use two different browsers, devices, or isolated browser profiles. Create distinct local names, open Krillnesia Online, create a private Duel 1v1 room, join with its code, and start when both are connected. Verify shared prompt, shared countdown, independent answers, seven rounds, score, draw, reconnect, and original local game. Duel is currently casual; old Party mode retains its rating option.

The answer bank is included in the static local game, so do not treat online scores as cheat-proof.


## API subdomain

- `ilyxx.dev`: GitHub Pages, DNS only.
- `www.ilyxx.dev`: `slapp13.github.io`, DNS only.
- `api.ilyxx.dev`: Cloudflare Worker Custom Domain.
- Browser CORS origin: `https://ilyxx.dev`.
- WebSocket endpoint: `wss://api.ilyxx.dev`.
