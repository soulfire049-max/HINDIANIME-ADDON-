const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 7000;
const BASE = process.env.BASE_URL || "";
const ADDON_ID = "community.hindianime.catalog";
const STREAMS_FILE = path.join(__dirname, "streams.json");

const manifest = {
  id: ADDON_ID,
  version: "1.0.0",
  name: "HINDIANIME ADDON",
  description: "Anime catalog and metadata powered by AniList. Playback requires authorized stream links.",
  resources: ["catalog", "meta", "stream"],
  types: ["series"],
  idPrefixes: ["anilist:"],
  catalogs: [
    { type: "series", id: "popular", name: "Popular Anime" },
    { type: "series", id: "trending", name: "Trending Anime" },
    { type: "series", id: "top", name: "Top Rated Anime" }
  ]
};

const query = `
query ($page: Int, $perPage: Int, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    media(type: ANIME, sort: $sort, isAdult: false) {
      id
      title { romaji english }
      description(asHtml: false)
      coverImage { extraLarge large }
      bannerImage
      episodes
      seasonYear
      averageScore
      genres
      status
      siteUrl
    }
  }
}`;

async function anilist(sort, page=1) {
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ query, variables: { page, perPage: 20, sort } })
  });
  if (!response.ok) throw new Error("AniList request failed: " + response.status);
  const data = await response.json();
  return data.data.Page.media;
}

function toMeta(a) {
  return {
    id: `anilist:${a.id}`,
    type: "series",
    name: a.title.english || a.title.romaji || "Untitled anime",
    poster: a.coverImage.extraLarge || a.coverImage.large,
    background: a.bannerImage || undefined,
    description: (a.description || "").replace(/<[^>]*>/g, ""),
    genres: a.genres || [],
    releaseInfo: a.seasonYear ? String(a.seasonYear) : undefined,
    imdbRating: a.averageScore ? (a.averageScore / 10).toFixed(1) : undefined,
    videos: []
  };
}

function readStreams() {
  try { return JSON.parse(fs.readFileSync(STREAMS_FILE, "utf8")); }
  catch { return {}; }
}

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=300"
  });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    return res.end();
  }

  try {
    if (url.pathname === "/manifest.json") return send(res, 200, manifest);

    if (url.pathname === "/catalog/series/popular.json" ||
        url.pathname === "/catalog/series/trending.json" ||
        url.pathname === "/catalog/series/top.json") {
      const kind = url.pathname.split("/")[3].replace(".json", "");
      const sort = kind === "trending" ? ["TRENDING_DESC"] :
                   kind === "top" ? ["SCORE_DESC"] : ["POPULARITY_DESC"];
      const page = Math.max(1, Number(url.searchParams.get("skip") || 0) / 20 + 1);
      const media = await anilist(sort, Math.floor(page));
      return send(res, 200, { metas: media.map(toMeta) });
    }

    const metaMatch = url.pathname.match(/^\/meta\/series\/anilist:(\d+)\.json$/);
    if (metaMatch) {
      const id = Number(metaMatch[1]);
      const q = `query ($id: Int) {
        Media(id: $id, type: ANIME) {
          id title { romaji english } description(asHtml: false)
          coverImage { extraLarge large } bannerImage episodes seasonYear
          averageScore genres status siteUrl
        }
      }`;
      const r = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ query: q, variables: { id } })
      });
      if (!r.ok) return send(res, 502, { error: "AniList unavailable" });
      const data = await r.json();
      if (!data.data.Media) return send(res, 404, { error: "Anime not found" });
      return send(res, 200, { meta: toMeta(data.data.Media) });
    }

    const streamMatch = url.pathname.match(/^\/stream\/series\/anilist:(\d+)\.json$/);
    if (streamMatch) {
      const animeId = streamMatch[1];
      const all = readStreams();
      // Only add links that you own or are authorized to distribute.
      return send(res, 200, { streams: all[animeId] || [] });
    }

    return send(res, 404, { error: "Not found" });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: "Addon error", detail: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`HINDIANIME ADDON running on port ${PORT}`);
  console.log(`Manifest: ${BASE || "http://localhost:" + PORT}/manifest.json`);
});
