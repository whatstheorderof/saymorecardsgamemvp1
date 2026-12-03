const {test} = require("node:test");
const assert = require("node:assert/strict");
const {handle} = require("../lib/rooms.cjs");
const {memoryStore} = require("./dev.cjs");
const packs = require("../lib/room-packs.json");
const fs = require("node:fs");
const vm = require("node:vm");
test("catalogue contains 2,164 distinct card IDs, including eight pilots and two discovery packs",()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve("../site/cards.js"),"utf8"),context);
  const {SAY_MORE_CARDS:cards,SAY_MORE_PACKS:info,SAY_MORE_COUNTS:counts}=context.window;
  assert.equal(cards.length,2164);assert.equal(new Set(cards.map(c=>c.id)).size,2164);
  assert.equal(Object.keys(counts.bySet).length,50);assert.equal(info.length,26);
  const pilots = ["Petty Hills","Same Day, Two Stories","Catch Me Up","Show & Tell","The Fan & the Maker","Before You Move In","Firsts at Any Age","The Group Chat"];
  for(const name of pilots)assert.equal(counts.bySet[name],8);
  for(const {name} of info.filter(p=>!pilots.includes(p.name)))assert.equal(counts.bySet[name],50);
  assert.equal(info.filter(p=>p.theme==="Getting to know each other").length,2);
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
test("all 50 packs deal six distinct cards and invalid packs are rejected",async()=>{
  const store=memoryStore(),player="1".repeat(32);let n=0;
  assert.equal(Object.keys(packs).length,50);
  for(const pack of ["",...Object.keys(packs)]) {
    const {cards}=await handle(store,{player,action:"create",pack},String(n++));
    assert.equal(cards.length,6);assert.equal(new Set(cards).size,6);
    if(pack)assert.ok(cards.every(id=>packs[pack].includes(id)));
  }
  await assert.rejects(handle(store,{player,action:"create",pack:"unknown"},"local"),{status:400});
});
