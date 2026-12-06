// ============================================================
//  config.js : seul fichier à modifier pour brancher le site à l'API
//  À placer à côté de index.html (même dossier du dépôt GitHub Pages).
//
//  ⚠ Ne mettez JAMAIS votre Client ID MyAnimeList ici : il est stocké
//  uniquement comme secret (MAL_CLIENT_ID) dans le Worker Cloudflare.
//  Ce fichier ne contient que l'adresse publique du Worker.
// ============================================================
window.MAL_CONFIG = {
  // URL de votre Cloudflare Worker, sans slash final
  WORKER_URL: "https://mal.nathanbest66250.workers.dev",

  // Pseudo MyAnimeList chargé par défaut (laisser vide pour ne rien charger)
  DEFAULT_USER: "",
};
