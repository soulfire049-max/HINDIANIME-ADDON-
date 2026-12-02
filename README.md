# HINDIANIME ADDON

A simple Stremio-compatible anime catalog addon. Anime metadata comes from AniList.

## Features
- Popular, trending and top-rated anime catalogs
- Anime posters, descriptions, genres and ratings
- Metadata lookup by AniList ID
- Stream endpoint ready for links you own or are authorized to distribute

## Run locally
Requires Node.js 18 or newer.

```bash
npm start
```

Open `http://localhost:7000/manifest.json` to check the manifest.

## Add to Stremio
After deploying this server, open Stremio's Addons page and install:
`https://YOUR-HOST/manifest.json`

Use your actual deployed host, not the example URL.

## Authorized playback links
The addon deliberately does not scrape or copy streams from third-party anime sites.
You can add direct video links only when you own them or have permission to distribute them.

`streams.json` format:

```json
{
  "ANILIST_ANIME_ID": [
    {
      "title": "Episode 1",
      "url": "https://your-authorized-host.example/video.mp4",
      "behaviorHints": {
        "notWebReady": false
      }
    }
  ]
}
```

The example above is a schema illustration, not a real video URL. For episode-level playback, add authorized links for each anime and episode, and ensure the host permits playback in Stremio.

## Deploy on Render
1. Create a GitHub repository and upload all files from this folder.
2. In Render, create a **New Web Service** and connect the repository.
3. Runtime: Node. Build command: `npm install` (or leave blank). Start command: `npm start`.
4. Deploy. Render will provide a public HTTPS URL.
5. Test `https://YOUR-HOST/manifest.json`, then install that URL in Stremio.

## Notes
- AniList provides anime metadata; it does not provide episode video streams.
- Catalog entries are metadata records and may not include episode playback.
- Keep `streams.json` valid JSON when editing it.
