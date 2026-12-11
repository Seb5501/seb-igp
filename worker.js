// Serves the game's files (public/igp/...) on the route seb.how/igp*. Cloudflare serves matching
// files before this runs; this only answers requests for files that don't exist (404).
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
