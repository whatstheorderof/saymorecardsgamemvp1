const {test} = require("node:test");
const assert = require("node:assert/strict");
const {handle} = require("../lib/rooms.cjs");
const {memoryStore} = require("./dev.cjs");
const packs = require("../lib/room-packs.json");
const fs = require("node:fs");
const vm = require("node:vm");
test("browser catalogue contains 2,000 stable card IDs and 16 new packs of 50",()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve("../site/cards.js"),"utf8"),context);
  const {SAY_MORE_CARDS:cards,SAY_MORE_PACKS:info,SAY_MORE_COUNTS:counts}=context.window;
  assert.equal(cards.length,2000);assert.equal(new Set(cards.map(c=>c.id)).size,2000);
  assert.equal(Object.keys(counts.bySet).length,40);assert.equal(info.length,16);
  for(const {name} of info)assert.equal(counts.bySet[name],50);
});
test("two seats reconnect, do not skip turns, and stop on card six", async()=>{
  const store=memoryStore(),host="a".repeat(32),guest="b".repeat(32),third="c".repeat(32);
  const send=(player,action,fields)=>handle(store,{player,action,...fields},"local");
  const {room,cards}=await send(host,"create",{pack:"Long-Distance Rituals"});
  assert.equal(new Set(cards).size,6);
  assert.ok(cards.every(id=>packs["Long-Distance Rituals"].includes(id)));
  await assert.rejects(send(host,"advance",{room,index:0}),{status:409});
  assert.equal((await send(guest,"join",{room})).role,"Guest");
  await assert.rejects(send(third,"join",{room}),{status:403});
  await Promise.all([send(host,"advance",{room,index:0}),send(guest,"advance",{room,index:0})]);
  const synced=await send(guest,"read",{room});
  assert.equal(synced.index,1);assert.deepEqual(synced.cards,cards);
  for(let index=1;index<6;index++)await send(guest,"advance",{room,index});
  assert.equal((await send(host,"read",{room})).index,5);
  await assert.rejects(send(guest,"read",{room:"0".repeat(32)}),{status:404});
});
test("all 40 packs deal six cards and invalid packs are rejected",async()=>{
  const store=memoryStore(),player="1".repeat(32);let n=0;
  assert.equal(Object.keys(packs).length,40);
  for(const pack of ["",...Object.keys(packs)])assert.equal((await handle(store,{player,action:"create",pack},String(n++))).cards.length,6);
  await assert.rejects(handle(store,{player,action:"create",pack:"unknown"},"local"),{status:400});
});
