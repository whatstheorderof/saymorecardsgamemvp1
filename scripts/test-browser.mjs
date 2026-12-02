import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const child=spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-pipe','--user-data-dir='+mkdtempSync(join(tmpdir(),'saymore-chrome-'))],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let buf='',id=0; const pending=new Map();
child.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){let m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(pending.has(m.id)){let [res,rej]=pending.get(m.id);pending.delete(m.id);m.error?rej(Error(m.error.message)):res(m.result);}}});
function call(method,params={},sessionId){return new Promise((res,rej)=>{pending.set(++id,[res,rej]);child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');});}
const timeout=setTimeout(()=>{child.kill();process.exit(2)},45000);
const origin=process.env.TEST_ORIGIN || 'http://127.0.0.1:3033';
try {
  async function browser(width, touch) {
    const {browserContextId}=await call('Target.createBrowserContext');
    const {targetId}=await call('Target.createTarget',{browserContextId,url:'about:blank'});
    const {sessionId:s}=await call('Target.attachToTarget',{targetId,flatten:true});
    await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:touch},s);
    await call('Emulation.setTouchEmulationEnabled',{enabled:touch},s);
    const run=async expression=>{
      const r=await call('Runtime.evaluate',{expression,returnByValue:true},s);
      if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };
    const until=async expression=>{
      for(let i=0;i<100;i++){if(await run(expression))return;await new Promise(r=>setTimeout(r,100));}
      throw Error('Timed out: '+expression);
    };
    const open=async path=>{await call('Page.navigate',{url:new URL(path,origin).href},s);await until('document.readyState==="complete" && typeof choosePack==="function"');};
    return {open,run,until};
  }
  const phone=await browser(390,true),desk=await browser(1440,false);
  async function pick(p,selector,term,name){
    await p.run('document.querySelector('+JSON.stringify(selector)+').click()');
    assert.equal(await p.run('picker.open'),true);
    assert.equal(await p.run('document.activeElement===packSearch'),p===desk);
    await p.run('packSearch.value='+JSON.stringify(term)+';packSearch.dispatchEvent(new Event("input"))');
    await p.run('packResults.querySelector('+JSON.stringify('button[data-pack="'+name+'"]')+').click()');
  }
  for(const p of [phone,desk]) {
    await p.open('/');
    assert.equal(await p.run('cards.length'),2000);
    await pick(p,'[data-picker]','compatibility','Potential Partners');
    assert.equal(await p.run('state.current.set'),'Potential Partners');
    assert.equal(await p.run('document.querySelector(".history-group").open'),false);
    await p.run('document.querySelector(".history-group summary").click();document.querySelector("[data-disclosure=counts] summary").click()');
    await p.run('displayCard(cards.reduce((a,b)=>a.prompt.length>b.prompt.length?a:b),{pushHistory:true})');
    assert.equal(await p.run('Array.from(historyList.querySelectorAll("li,button,p")).every(n=>n.scrollWidth<=n.clientWidth+1) && historyList.scrollWidth<=historyList.clientWidth+1'),true);
    await p.run('document.querySelector("[data-background-picker] summary").click();document.querySelector("input[value=sky]").click()');
    assert.equal(await p.run('getComputedStyle(document.body).backgroundColor'),'rgb(214, 233, 246)');
    await p.open('/');
    assert.equal(await p.run('document.querySelector(".history-group").open && document.querySelector("[data-disclosure=counts]").open && document.querySelector("input[value=sky]").checked'),true);
    await p.run('document.querySelector(".history-group summary").click();document.querySelector("[data-disclosure=counts] summary").click()');
    assert.equal(await p.run('turnPlayer.hidden'),true);
    await p.run('playingPack.click()');
    assert.equal(await p.run('packResults.querySelector("h3").textContent'),'Recent packs');
    assert.equal(await p.run('packResults.querySelector("button").getAttribute("aria-pressed")'),'true');
    await p.run('picker.close()');
    await pick(p,'#sessionPack','colleagues','Teams Edition');
    await p.run('startSession.click()');
    assert.equal(await p.run('state.current.set'),'Teams Edition');
    assert.match(await p.run('turnPlayer.textContent'),/Turn 1/);
    await p.run('setMode(modeById("roulette"))');
    await pick(p,'#roulettePack','handmade','Making Things by Hand');
    await p.run('spinBottle()');await p.until('!state.isShuffling');
    assert.equal(await p.run('state.current.set'),'Making Things by Hand');
    assert.equal(await p.run('els.drawCard.getBoundingClientRect().top >= els.cardFace.getBoundingClientRect().bottom'),true);
    assert.equal(await p.run('document.documentElement.scrollWidth<=innerWidth'),true);
    if(p===desk){
      await p.run('document.body.style.zoom="200%";playingPack.click()');
      assert.equal(await p.run('picker.getBoundingClientRect().right<=innerWidth'),true);
      await p.run('picker.close();document.body.style.zoom=""');
    }
  }
  console.log('Picker, aliases, recents, focus, guided turn, roulette, responsive controls passed.');
  await phone.open('/together');await phone.until('!live.disabled');
  assert.equal(await phone.run('document.querySelector("input[value=sky]").checked'),true);
  await pick(phone,'#pack','time zones','Long-Distance Rituals');
  await phone.run('live.click()');await phone.until('location.hash.startsWith("#room=") && !hand.hidden');
  const invite=await phone.run('location.href');await desk.open(invite);
  await desk.run('join.click()');await desk.until('!hand.hidden && !next.disabled');await phone.until('!next.disabled');
  assert.equal(await desk.run('code.textContent'),await phone.run('code.textContent'));
  await desk.run('pass.click()');await phone.until('turn.textContent.startsWith("Card 2")');
  await desk.open(invite);await desk.until('!hand.hidden && turn.textContent.startsWith("Card 2")');
  await phone.run('next.click()');await desk.until('turn.textContent.startsWith("Card 3")');
  assert.equal(await desk.run('code.textContent'),await phone.run('code.textContent'));
  await phone.open('/together');await phone.run('deal.requestSubmit()');await phone.until('!hand.hidden');
  await desk.open(await phone.run('location.href'));await desk.until('!hand.hidden');
  assert.equal(await desk.run('code.textContent'),await phone.run('code.textContent'));
  console.log('Two independent browser profiles: live invitation, guest pass, host advance, reload and message hand passed.');
} finally {clearTimeout(timeout);child.kill();}
