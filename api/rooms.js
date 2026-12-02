const {handle,redisStore} = require("../lib/rooms.cjs");
module.exports = async (req,res) => {
  res.setHeader("Cache-Control","no-store");
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const secret = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (req.method === "GET") return res.status(200).json({available:Boolean(url && secret)});
  if (req.method !== "POST") return res.status(405).end();
  if (!req.headers["content-type"]?.startsWith("application/json")) return res.status(415).end();
  if (!url || !secret) return res.status(503).json({error:"Live rooms are not connected yet. Play by message instead."});
  try {
    const ip = String(req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0];
    const state = await handle(redisStore(url,secret),req.body,ip);
    return res.status(200).json(state);
  } catch(error) {
    return res.status(error.status || 503).json({error:error.status ? error.message : "Room temporarily unavailable. Try again shortly."});
  }
};
