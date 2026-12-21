const {handle,redisStore} = require("../lib/rooms.cjs");
// Keep each integration's URL and token together. Pasted values may be quoted.
function clean(value = "") {
  return value.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}
function storage() {
  const env = process.env;
  for (const [endpoint,token] of [[env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
                                  [env.KV_REST_API_URL, env.KV_REST_API_TOKEN]]) {
    const url = clean(endpoint), secret = clean(token).replace(/^Bearer\s+/i,"");
    if (url.startsWith("https://") && secret) return redisStore(url,secret);
  }
}
module.exports = async (req,res) => {
  res.setHeader("Cache-Control","no-store");
  const store = storage();
  if (req.method === "GET") {
    if (!store) return res.status(200).json({available:false,reason:"configuration"});
    try {
      await store.get("saymore:health");
      return res.status(200).json({available:true});
    } catch (error) {
      return res.status(200).json({available:false,reason:error.storageReason || "connection"});
    }
  }
  if (req.method !== "POST") return res.status(405).end();
  if (!req.headers["content-type"]?.startsWith("application/json")) return res.status(415).end();
  if (!store) return res.status(503).json({error:"Live rooms are not connected yet. Play by message instead."});
  try {
    const ip = String(req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0];
    const state = await handle(store,req.body,ip);
    return res.status(200).json(state);
  } catch(error) {
    return res.status(error.status || 503).json({error:error.status ? error.message : "Room temporarily unavailable. Try again shortly."});
  }
};
