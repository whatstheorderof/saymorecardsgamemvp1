const {test} = require("node:test");
const assert = require("node:assert/strict");
const {handle} = require("../lib/rooms.cjs");
const {memoryStore} = require("./dev.cjs");
const packs = require("../lib/room-packs.json");
const host="a".repeat(32),guest="b".repeat(32);

test("The shared clock waits for two seats, survives reconnection and rejects stale actions",async t=>{
  const store=memoryStore();
  let now=10000000;
  t.mock.method(Date,"now",()=>now);
  const deal = packs["First Date"].slice(0,6);
  const created=await handle(store,{action:"create",pack:"First Date",player:host,mode:"quickfire",seconds:15,hand:deal},"test");
  const send=(player,action,r=created)=>handle(store,{action,player,room:r.room,index:r.index,revision:r.revision},"test");
  assert.deepEqual(created.cards,deal);
  assert.equal(created.deadline,null);
  assert.equal(created.first,"Host");
  await assert.rejects(send(host,"pause"),{status:409});
  now+=40000;
  const joined=await send(guest,"join");
  assert.equal(joined.deadline,now+16000);
  assert.equal((await send(host,"read")).deadline,joined.deadline);
  now+=5200;
  const paused=await send(host,"pause",joined);
  assert.equal(paused.remainingMs,10800);
  now+=70000;
  const rejoin=await send(guest,"join");
  assert.equal(rejoin.remainingMs,10800);
  const stale=await send(guest,"restart",joined);
  assert.equal(stale.revision,paused.revision);
  const resume=await send(guest,"resume",rejoin);
  assert.equal(resume.deadline,now+10800);
  now+=11000;
  const expired=await send(host,"read");
  assert.equal(expired.index,0);
  assert.ok(expired.deadline<expired.serverTime);
  const restart=await send(host,"restart",expired);
  assert.equal(restart.deadline,now+16000);
  const both=await Promise.all([send(host,"advance",restart),send(guest,"advance",restart)]);
  assert.equal(both[0].index,1);
  assert.equal(both[0].deadline,both[1].deadline);
  assert.equal(both[0].first,"Guest");
  let turn=both[0];
  while(turn.index<5) turn=await send(guest,"advance",turn);
  const last=await send(host,"pause",turn);
  assert.equal(last.index,5);
  assert.equal((await send(guest,"read")).remainingMs,15000);
  now+=7200000;
  await assert.rejects(send(guest,"read"),{status:404});
});

test("All timed formats validate options and agree on Roulette order", async()=>{
  const store=memoryStore();
  const create=options=>handle(store,{player:host,action:"create",pack:"",...options},"test");
  for (const [mode,seconds] of [["quickfire",5],["long-answer",120],["roulette",0],["roulette",30]]) {
    const room=await create({mode,seconds});
    const other=await handle(store,{room:room.room,player:guest,action:"join"},"test");
    assert.equal(other.first,room.first);
    assert.equal(other.mode,mode);
    assert.equal(other.seconds,seconds);
  }
  for(const options of [{mode:"unknown"},{mode:"quickfire",seconds:-1},{mode:"long-answer",seconds:5},
       {hand:Array(6).fill("ICE-04")},{hand:["bad"]},{seconds:12}]) {
    await assert.rejects(create(options),{status:400});
  }
});
