# YouTube Data API setup

Converge uses the YouTube Data API v3 for public channel verification, recent uploads, and public video metrics. The API key stays on the backend; never put it in Angular environment files or browser code.

## Create a key

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. In **APIs & Services → Library**, enable **YouTube Data API v3** for that project.
3. In **APIs & Services → Credentials**, create an **API key**. Public read-only channel/video data can use an API key; OAuth is not required for these Converge features.
4. Restrict the key to **YouTube Data API v3**. Keep it server-side. Since requests originate from the backend, do not add browser referrer restrictions. Use an IP restriction only if the backend has a stable egress IP.
5. In `converge-backend/.env`, set `YOUTUBE_API_KEY=your-real-key` (replace the value; do not commit `.env`).
6. Start or restart the local backend using `./scripts/start-local.ps1` from PowerShell. The script loads `.env` into the backend process. For production, configure `YOUTUBE_API_KEY` as a secret environment variable in the backend hosting provider.

## Verify it

Open `http://localhost:8080/api/health`. The response should include `"youtubeConfigured":true`; this reports only whether a key is set and never returns the key. Then open a creator, choose **Link platform → YouTube**, enter a public handle or channel URL, and choose **Verify & link**. Finally, open **Add deliverables** and choose YouTube to see its latest public uploads.

An invalid channel is rejected before it is linked. If the key is missing, the app will say so. If Google rejects the key, check that YouTube Data API v3 is enabled and the key is restricted to that API. A quota or API restriction error is shown separately.

## API usage

YouTube account verification uses `channels.list` with `forHandle` or `id` (1 quota unit per call). Recent uploads are read from the channel's uploads playlist. Avoid repeatedly refreshing many creator accounts, and monitor usage in **Google Cloud Console → APIs & Services → YouTube Data API v3 → Quotas**. Most YouTube Data API methods use the default shared daily quota; additional playlist pages consume more units.
