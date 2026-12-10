# Movie Finder

Movie Finder is a small web app for browsing trending movies and TV shows, searching for movies, and viewing title details and streaming availability by country. It uses TMDB for movie data and JustWatch data returned by TMDB for streaming providers. Sakura adds the falling-petal effect.

## How it works

- `index.html` and `index.css` define the page and its layout.
- `main.ts` renders trending/search results, opens the details dialog, and calls the TMDB API proxy.
- `dist/main.js` is the compiled browser script loaded by the page.
- `vendor/` contains the Sakura JavaScript and CSS assets. They are kept in the repository because GitHub Pages does not publish `node_modules/`.
- `server.js` serves the app locally and forwards approved TMDB requests. In Render, it runs as an API-only service.
- `api-config.js` contains the public URL of that API service. It is not a secret.
- `render.yaml` describes the Render service; adding this file does not create or deploy the service.

The browser never needs the TMDB token. The Node server reads `TMDB_ACCESS_TOKEN` from its environment and adds it to requests to TMDB. The proxy only allows the specific read-only routes the app uses.

## Run locally

Requirements: Node.js 20.18+ or 22.9+ and npm. Render is configured to use Node 22.18.

1. Install dependencies:

   ```powershell
   npm ci
   ```

2. Create a local environment file and edit it to contain a valid TMDB read access token:

   ```powershell
   Copy-Item .env.example .env
   ```

   `.env` is ignored by Git. Never commit it or put the token in browser code.

3. Start the app:

   ```powershell
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000).

The server reads `.env` when present, or uses environment variables supplied by the hosting platform. To compile changes to `main.ts`, run `npx tsc` and publish the resulting `dist/main.js` as well. The TypeScript compiler is not currently listed as a project dependency.

## Deployment

The public frontend is GitHub Pages at <https://somyayq.github.io/Movies-Search/>. GitHub Pages serves static files; it cannot run `server.js` or keep the TMDB token secret. The backend is intended to run separately on Render.

To connect them:

1. Push the backend setup files to the repository: `server.js`, `render.yaml`, `package.json`, `package-lock.json`, `.gitignore`, and `.env.example`.
2. In Render, choose **New → Blueprint**, connect `somyayq/Movies-Search`, and select the `main` branch. Render reads `render.yaml` and creates the `movies-search-tmdb-api` service.
3. Set `TMDB_ACCESS_TOKEN` in Render's environment settings using a newly rotated token. Do not commit the value.
4. Wait for the Render service health check at `/health` to pass. The expected service URL is `https://movies-search-tmdb-api.onrender.com`.
5. Confirm that URL matches `api-config.js`. If Render assigns a different URL, update the config to use `<service-url>/api/tmdb`.
6. Push the frontend changes, including `api-config.js`, `index.html`, `main.ts`, and the compiled `dist/main.js`. GitHub Pages will then call the Render API.

Deploy the backend before changing the Pages frontend to point to it. Otherwise, the page may load while its search and details requests fail until the Render service is available. The Render CORS setting is restricted to `https://somyayq.github.io`.

The configured Render plan is free. Free services can sleep when idle, so the first request after a quiet period may take longer.

## Updating the Sakura effect

The page loads `vendor/sakura.min.js` and `vendor/sakura.min.css`. Keep these assets in the repository and preserve `vendor/sakura-js-LICENSE.txt`. Do not change the page back to `node_modules/sakura-js/...` paths: those files are not included in the GitHub Pages deployment.

## Important security note

A TMDB token was previously present in browser code. Removing it from the current files does not invalidate it or remove it from any commits where it may have appeared. Revoke/rotate that token in TMDB, use the new token only as the Render `TMDB_ACCESS_TOKEN` secret, and never publish `.env`.
