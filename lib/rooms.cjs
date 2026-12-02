const { randomBytes, randomInt, createHash } = require("node:crypto");
const packs = require("./room-packs.json");
const ttl = 2 * 60 * 60;
const hash = value => createHash("sha256").update(value).digest("hex");
const token = value => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };

function redisStore(url, secret) {
  const command = async (...args) => {
    const response = await fetch(url, {method:"POST", headers:{Authorization:"Bearer " + secret,"Content-Type":"application/json"},
      body:JSON.stringify(args), signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw Error("Room storage unavailable");
    const result = await response.json();
    if (result.error) throw Error("Room storage unavailable");
    return result.result;
  };
  return {
    get: key => command("GET",key),
    create: (key, value) => command("SET",key,value,"EX",ttl,"NX"),
    swap: (key, before, after) => command("EVAL","if redis.call('get',KEYS[1])==ARGV[1] then redis.call('set',KEYS[1],ARGV[2],'KEEPTTL'); return 1 end return 0",1,key,before,after),
    limit: key => command("EVAL","local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('expire',KEYS[1],600) end; return n",1,key)
  };
}

async function handle(store, input, ip) {
  const { action, room, player, pack, index } = input || {};
  if (!token(player)) fail(400,"This device could not identify its seat.");
  const identity = hash(player);
  if (action === "create") {
    if (pack !== "" && (typeof pack !== "string" || !Object.hasOwn(packs,pack))) fail(400,"Choose a valid pack.");
    if (await store.limit("saymore:limits:" + hash(ip)) > 15) fail(429,"Too many new rooms. Try again in ten minutes.");
    const pool = pack ? [...packs[pack]] : Object.values(packs).flat();
    const cards = Array.from({length:6},()=>pool.splice(randomInt(pool.length),1)[0]);
    const id = randomBytes(16).toString("hex");
    const state = {host:identity,guest:null,cards,index:0};
    if (!await store.create("saymore:room:"+id, JSON.stringify(state))) fail(503,"Please try creating the room again.");
    return {room:id,role:"Host",ready:false,cards,index:0};
  }
  if (!token(room) || !["join","read","advance"].includes(action)) fail(400,"Invalid room request.");
  const key = "saymore:room:"+room;
  for (let retry=0;retry<4;retry++) {
    const before = await store.get(key);
    if (!before) fail(404,"This room has expired or does not exist.");
    const state = JSON.parse(before);
    let role = state.host === identity ? "Host" : state.guest === identity ? "Guest" : null;
    if (!role) {
      if (state.guest) fail(403,"Both seats in this room are taken.");
      if (action !== "join") fail(403,"Join this room to play.");
      state.guest = identity; role = "Guest";
    }
    if (action === "advance") {
      if (!Number.isInteger(index) || index < 0 || index >= 6) fail(400,"Invalid turn.");
      if (!state.guest) fail(409,"Wait for your friend to join.");
      if (index === state.index && state.index < state.cards.length-1) state.index++;
    }
    const after = JSON.stringify(state);
    if (before !== after && !await store.swap(key,before,after)) continue;
    return {room,role,ready:Boolean(state.guest),cards:state.cards,index:state.index};
  }
  fail(409,"The turn just changed. Try again.");
}

module.exports = {handle,redisStore,ttl};
