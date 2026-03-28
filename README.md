# Junco web app

React + Vite SPA for [Junco](https://www.tryjunco.com). The API and database live in the **junco-backend** repository—clone it next to this repo and follow its README for Postgres, `.env`, and `uvicorn` on port **8000**.

## Local development

```bash
npm install
npm run dev
```

Vite serves on `http://localhost:5173` and proxies API routes to `http://localhost:8000` (see `vite.config.ts`). Set `FRONTEND_URL=http://localhost:5173` in the backend `.env` for CORS.

## Tests

```bash
npm test -- --run
```

## Build

```bash
npm run build
```

To have the FastAPI server serve this build, set `SPA_DIST_PATH` in the backend `.env` to the absolute or relative path of this directory’s `dist/` folder after `npm run build`.
