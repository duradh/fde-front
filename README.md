# fde-front

React frontend for the Prior Authorization Copilot.

## Deploy to Vercel

1. Import `https://github.com/duradh/fde-front` in Vercel.
2. Keep the project root at the repository root.
3. Use the `npm run build` build command and `dist` output directory.
4. Add the environment variable `VITE_API_URL` for the Production environment. Set it to the public backend origin, for example `https://your-backend.ngrok-free.app` (no trailing slash).
5. Deploy or redeploy after setting the variable.

The Vercel rewrite in `vercel.json` sends app routes such as `/dashboard`, `/gateway`, and `/evaluations` to the frontend entrypoint.

## Connect a local backend through ngrok

Run the FastAPI backend on port 8000, then start a tunnel in another terminal:

```powershell
ngrok http 8000
```

Set `VITE_API_URL` in Vercel to the HTTPS forwarding origin printed by ngrok. Configure the backend's `CORS_ORIGINS` environment variable to the exact Vercel site origin, such as `https://your-project.vercel.app`, then restart the backend. Do not include a path or trailing slash in either value.

An ngrok tunnel only stays available while the local backend and ngrok process are running. A temporary ngrok URL also changes when the tunnel restarts, so update `VITE_API_URL` and redeploy when that happens. Do not expose the AI gateway port or use real patient information with this prototype.

## Local development

```powershell
npm install
npm run dev
```

The local API default is `http://localhost:8000`. Set `VITE_API_URL` to override it.
