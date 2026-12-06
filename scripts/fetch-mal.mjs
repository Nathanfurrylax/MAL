// Télécharge vos listes anime/manga et les classements via l'API officielle MAL v2
// et les écrit dans data/*.json. Exécuté par GitHub Actions (Node 20, aucune dépendance).
// Le Client ID est lu dans la variable d'environnement MAL_CLIENT_ID (secret GitHub).

import { readFile, writeFile, mkdir } from "node:fs/promises";

const API = "https://api.myanimelist.net/v2";
const CLIENT_ID = process.env.MAL_CLIENT_ID;
if (!CLIENT_ID) {
  console.error("Secret MAL_CLIENT_ID manquant (Settings > Secrets and variables > Actions).");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(pathOrUrl) {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : API + pathOrUrl;
  for (let essai = 1; essai <= 3; essai++) {
    const r = await fetch(url, {
      headers: { "X-MAL-CLIENT-ID": CLIENT_ID, Accept: "application/json" },
    });
    if (r.ok) return r.json();
    if (r.status >= 500 || r.status === 429) {
      await sleep(1500 * essai);
      continue;
    }
    throw new Error(`HTTP ${r.status} sur ${url.replace(API, "")}`);
  }
  throw new Error("Échec après 3 essais : " + url.replace(API, ""));
}

const FIELDS = {
  anime: "list_status,num_episodes,mean,media_type,status,genres",
  manga: "list_status,num_chapters,num_volumes,mean,media_type,genres",
};

async function fetchList(user, kind) {
  let next = `/users/${encodeURIComponent(user)}/${kind}list?fields=${FIELDS[kind]}&limit=1000&nsfw=true`;
  const out = [];
  for (let page = 0; next && page < 20; page++) {
    const d = await get(next);
    for (const { node: n, list_status: l } of d.data || []) {
      out.push({
        id: n.id,
        title: n.title,
        picture: n.main_picture?.large || n.main_picture?.medium || "",
        mean: n.mean ?? null,
        media_type: n.media_type || "",
        total: (kind === "anime" ? n.num_episodes : n.num_chapters) || 0,
        genres: (n.genres || []).map((g) => g.name),
        status: l.status,
        score: l.score || 0,
        progress: (kind === "anime" ? l.num_episodes_watched : l.num_chapters_read) || 0,
        volumes_read: l.num_volumes_read || 0,
        updated_at: l.updated_at || "",
      });
    }
    next = d.paging?.next || "";
    if (next) await sleep(400);
  }
  return out;
}

async function fetchRanking(kind) {
  const f =
    kind === "anime"
      ? "id,title,main_picture,mean,rank,num_episodes"
      : "id,title,main_picture,mean,rank,num_chapters";
  const d = await get(`/${kind}/ranking?ranking_type=all&limit=10&fields=${f}`);
  return (d.data || []).map(({ node: n, ranking }) => ({
    rank: ranking?.rank,
    id: n.id,
    title: n.title,
    picture: n.main_picture?.large || n.main_picture?.medium || "",
    mean: n.mean ?? null,
    total: (kind === "anime" ? n.num_episodes : n.num_chapters) || 0,
  }));
}

const save = (path, obj) => writeFile(path, JSON.stringify(obj));

const cfg = JSON.parse(await readFile("users.json", "utf8"));
const users = (cfg.users || []).filter((u) => /^[\w-]{2,16}$/.test(u));
if (!users.length) {
  console.error("users.json ne contient aucun pseudo valide.");
  process.exit(1);
}

await mkdir("data/users", { recursive: true });
const resume = [];
let succes = 0;

for (const user of users) {
  const entree = { name: user };
  try {
    for (const kind of ["anime", "manga"]) {
      const list = await fetchList(user, kind);
      await save(`data/users/${user}.${kind}.json`, list);
      entree[kind] = list.length;
      console.log(`✔ ${user} : ${list.length} ${kind}`);
    }
    succes++;
  } catch (e) {
    entree.error = String(e.message || e);
    console.error(`✘ ${user} : ${entree.error}`);
  }
  resume.push(entree);
}

try {
  await save("data/rankings.json", {
    anime: await fetchRanking("anime"),
    manga: await fetchRanking("manga"),
  });
} catch (e) {
  console.error("✘ classements : " + e.message);
}

await save("data/index.json", { generated_at: new Date().toISOString(), users: resume });
if (!succes) process.exit(1);
