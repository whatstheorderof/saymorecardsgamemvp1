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
    const result = await response.json().catch(()=>null);
    if (!response.ok || !result || !Object.hasOwn(result,"result") || result.error) {
      // Only return a fixed category. Provider errors may contain private data.
      const cause = String(result?.error || "");
      const storageReason = /archived|suspend|inactive|disabled|paused/i.test(cause) ? "inactive" :
        response.status===429 || /quota|limit exceeded/i.test(cause) ? "limit" :
        [401,403].includes(response.status) || /unauthorized|wrongpass|noauth/i.test(cause) ? "authentication" :
        response.status===404 ? "endpoint" : "unavailable";
      throw Object.assign(Error("Room storage unavailable"),{storageReason});
    }
    return result.result;
  };
  return {
    get: key => command("GET",key),
    create: (key, value) => command("SET",key,value,"EX",ttl,"NX"),
    swap: (key, before, after) => command("EVAL","if redis.call('get',KEYS[1])==ARGV[1] then redis.call('set',KEYS[1],ARGV[2],'KEEPTTL'); return 1 end return 0",1,key,before,after),
    limit: key => command("EVAL","local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('expire',KEYS[1],600) end; return n",1,key)
  };
}

const modes = new Set(["full","roulette","quickfire","long-answer","strangers","deep","speed","paired","dates","first-date","second-date","third-date","friends","on-camera","dinner-party","best-friends","family-plus","young-adults","transitions","healing","self","after-dark","creative","teams","family","community"]);
const times = {
  quickfire:[5,10,15,20,30,45,60],
  "long-answer":[60,90,120,180,240,300],
  roulette:[0,10,15,30,60,90,120,180,300]
};
const known = new Set(Object.values(packs).flat());
function start(state, ms = state.seconds*1000, lead = 1000) {
  // Give both seats a chance to receive a new turn before the first tick.
  state.deadline = ms ? Date.now()+lead+ms : null;
  state.remainingMs = null;
}
function first(state) {
  return (state.mode === "roulette" ? randomInt(2) : state.index%2) ? "Guest" : "Host";
}
function snapshot(state,room,role,received) {
  const {cards,index,mode,seconds,revision,first,deadline,remainingMs}=state;
  return {room,role,ready:Boolean(state.guest),cards,index,mode,seconds,revision,first,
    deadline,remainingMs,received,serverTime:Date.now()};
}
async function handle(store, input, ip) {
  const received = Date.now();
  const { action, room, player, pack, index, revision } = input || {};
  if (!token(player)) fail(400,"This device could not identify its seat.");
  const identity = hash(player);
  if (action === "create") {
    const {mode="full",seconds=0,hand} = input;
    if (!modes.has(mode) || !(times[mode] || [0]).includes(seconds)) fail(400,"Choose a valid mode and time.");
    if (pack !== "" && (typeof pack !== "string" || !Object.hasOwn(packs,pack))) fail(400,"Choose a valid pack.");
    if (hand !== undefined && (!Array.isArray(hand) || hand.length!==6 || new Set(hand).size!==6 ||
      !hand.every(id=>known.has(id) && (!pack || packs[pack].includes(id))))) fail(400,"Choose six different cards.");
    if (await store.limit("saymore:limits:" + hash(ip)) > 15) fail(429,"Too many new rooms. Try again in ten minutes.");
    const pool = pack ? [...packs[pack]] : [...known];
    const cards = hand || Array.from({length:6},()=>pool.splice(randomInt(pool.length),1)[0]);
    const id = randomBytes(16).toString("hex");
    const state = {host:identity,guest:null,cards,index:0,mode,seconds,revision:0,deadline:null,remainingMs:null};
    state.first=first(state);
    if (!await store.create("saymore:room:"+id, JSON.stringify(state))) fail(503,"Please try creating the room again.");
    return snapshot(state,id,"Host",received);
  }
  if (!token(room) || !["join","read","advance","pause","resume","restart"].includes(action)) fail(400,"Invalid room request.");
  const key = "saymore:room:"+room;
  for (let retry=0;retry<4;retry++) {
    const before = await store.get(key);
    if (!before) fail(404,"This room has expired or does not exist.");
    const state = JSON.parse(before);
    // Rooms already open during rollout remain untimed.
    if (!state.mode) Object.assign(state,{mode:"full",seconds:0,revision:0,first:first(state),deadline:null,remainingMs:null});
    let role = state.host === identity ? "Host" : state.guest === identity ? "Guest" : null;
    if (!role) {
      if (state.guest) fail(403,"Both seats in this room are taken.");
      if (action !== "join") fail(403,"Join this room to play.");
      state.guest = identity; role = "Guest";
      start(state);
      state.revision++;
    }
    if (action !== "join" && action !== "read") {
      if (!Number.isInteger(index) || index < 0 || index >= 6) fail(400,"Invalid turn.");
      if (!state.guest) fail(409,"Wait for your friend to join.");
      const legacy = action==="advance" && revision===undefined && !state.seconds;
      if (!legacy && !Number.isSafeInteger(revision)) fail(400,"Refresh your room to sync controls.");
      if (index === state.index && (legacy || revision === state.revision)) {
        if (action==="advance" && index<5) {
          state.index++;
          state.first=first(state);
          start(state);
        } else if (!state.seconds || action==="advance") {
          return snapshot(state,room,role,received);
        } else if (action==="restart") {
          start(state);
        } else if (action==="pause" && state.deadline>Date.now()) {
          state.remainingMs=Math.min(state.seconds*1000,Math.max(0,state.deadline-Date.now()));
          state.deadline=null;
        } else if (action==="resume" && state.remainingMs>0) {
          start(state,state.remainingMs,0);
        } else return snapshot(state,room,role,received);
        state.revision++;
      }
    }
    const after = JSON.stringify(state);
    if (before !== after && !await store.swap(key,before,after)) continue;
    return snapshot(state,room,role,received);
  }
  fail(409,"The turn just changed. Try again.");
}

module.exports = {handle,redisStore,ttl};
