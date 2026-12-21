(() => {
  const $ = id => document.getElementById(id);
  const questions = window.SAY_MORE_CARDS.filter(c => ["Question", "Expansion"].includes(c.type));
  const library = new Map(questions.map(c => [c.id, c]));
  const size = 6;
  let pack = "", hand = [], index = 0;
  let room = "", seat = "", ready = false, changing = false, timer;
  let state = null, mode = "full", clock;
  const durations = {
    quickfire:[5,10,15,20,30,45,60], "long-answer":[60,90,120,180,240,300],
    roulette:[0,10,15,30,60,90,120,180,300]
  };
  const presets = window.SAY_MORE_GUIDED;
  for (const preset of presets) $("mode").add(new Option(preset.name,preset.id));
  const names = new Map([...$("mode").options].map(o=>[o.value,o.text]));
  function options() {
    const id = $("mode").value;
    const items = durations[id] || [];
    $("duration").hidden = !items.length;
    $("seconds").replaceChildren(...items.map(n=>new Option(n ? (n%60 ? n+" sec" : n/60+" min") : "Off", n)));
    $("seconds").value = String(id==="quickfire" ? 15 : id==="long-answer" ? 120 : 0);
    if (presets.some(p=>p.id===id)) {
      pack = ""; $("pack").textContent = "Mode default";
    } else if (!pack) $("pack").textContent = "Mixed packs";
    availability();
  }
  function availability() {
    const timed = Number($("seconds").value)>0;
    $("async").hidden = timed;
    $("syncInfo").hidden = !timed;
  }
  $("mode").onchange=options;
  $("seconds").onchange=availability;
  options();

  function deal(id) {
    const preset = !pack && presets.find(p=>p.id===id);
    const pool = questions.filter(c=>pack ? c.set===pack : !preset ||
      (preset.sets.includes(c.set) && preset.depths.includes(c.depth) && preset.categories.includes(c.category)));
    const sequence = preset?.sequence || [];
    let cursor = 0;
    if (pool.length<size) throw Error("Choose a mode with at least six cards.");
    return Array.from({length:size},()=>{
      let matches = [];
      for (let i=0;i<sequence.length && !matches.length;i++) {
        const category = sequence[cursor++ % sequence.length];
        matches = pool.filter(c=>c.category===category);
      }
      const candidates=matches.length ? matches : pool;
      const chosen=candidates[Math.floor(Math.random()*candidates.length)];
      return pool.splice(pool.indexOf(chosen),1)[0].id;
    });
  }
  const params = () => new URLSearchParams(location.hash.slice(1));
  const validRoom = id => /^[a-f0-9]{32}$/.test(id || "");
  const api = "/api/rooms";
  $("pack").onclick = () => choosePack({active:pack, defaultLabel:"Mixed packs",choose(name){
    pack = name; $("pack").textContent = name || "Mixed packs";
  }});
  async function capability() {
    let available = false;
    try { available = location.protocol !== "file:" && (await (await fetch(api,{cache:"no-store",signal:AbortSignal.timeout(7000)})).json()).available; } catch {}
    $("live").disabled = !available;
    $("availability").textContent = available ? "" : "Live rooms are unavailable. Choose an untimed mode to deal by message, or refresh to try again.";
  }
  // A shared URL contains the invitation, never either player's private seat key.
  function player() {
    let key = localStorage.getItem("sayMoreLiveSeat");
    if (!validRoom(key)) {
      key = Array.from(crypto.getRandomValues(new Uint8Array(16)),n => n.toString(16).padStart(2,"0")).join("");
      localStorage.setItem("sayMoreLiveSeat",key);
    }
    return key;
  }
  async function request(action,extra={}) {
    let credential;
    try { credential = player(); } catch { throw Error("Allow local storage to keep your seat, or play by message."); }
    const target=room;
    const body=JSON.stringify({action,player:credential,room,...extra});
    // Only retry a command with its original revision. Creating a new room
    // twice would leave the first one orphaned.
    const guarded=Number.isSafeInteger(extra.revision);
    for (let attempt=0;;attempt++) {
      const sent=performance.now();
      try {
        const response = await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},
          cache:"no-store",body,signal:AbortSignal.timeout(8000)});
        const data = await response.json().catch(()=>null);
        if (!response.ok) throw Object.assign(Error(data?.error || "Room unavailable."),{status:response.status});
        if (!data) throw Error("Incomplete room response");
        data.anchor = performance.now();
        data.latency = Math.max(0,data.anchor-sent-(data.serverTime-data.received))/2;
        return data;
      } catch (error) {
        if (attempt || !guarded || (error.status && ![502,503,504].includes(error.status))) {
          throw error.status ? error : Error("Connection interrupted. Check your connection.");
        }
        await new Promise(resolve=>setTimeout(resolve,250));
        if (target!==room) throw error;
      }
    }
  }
  function show(section) {
    for (const id of ["setup","lobby","hand"]) $(id).hidden = id !== section;
  }
  function tick() {
    if (!state?.seconds) return;
    const ms = state.remainingMs ?? (state.deadline-state.serverTime-state.latency-(performance.now()-state.anchor));
    const left = state.ready ? Math.max(0,Math.min(state.seconds,Math.ceil(ms/1000))) : state.seconds;
    const label = left ? Math.floor(left/60)+":"+String(left%60).padStart(2,"0") : "Time’s up";
    if ($("remaining").textContent!==label) $("remaining").textContent=label;
    $("pause").disabled = !ready || changing || left===0;
    const action=state.remainingMs!=null ? "Resume" : "Pause";
    if ($("pause").textContent!==action) $("pause").textContent=action;
    $("restart").disabled = !ready || changing;
  }
  function accept(data, recalibrate=false) {
    if (data.room !== room || params().get("room") !== room || data.revision < state?.revision) return;
    // Anchor to the server's time sample, never the browser's wall clock.
    if (!recalibrate && state && state.revision===data.revision && data.latency>=state.latency) return;
    const changed = !state || data.revision!==state.revision;
    state = data;
    if (!changed) {tick();return;}
    mode = data.mode || "full";
    hand = data.cards; index = data.index; seat = data.role; ready = data.ready;
    show("hand"); paint();
    clearInterval(clock);
    if (state.seconds && ready && state.remainingMs==null) clock=setInterval(tick,125);
  }
  function schedule() {
    clearTimeout(timer);
    if (room && !document.hidden && (index<size-1 || state?.seconds)) timer=setTimeout(refresh,state?.seconds ? 750 : 2500);
  }
  function unavailable(id, error) {
    $("notice").textContent = error.message;
    if (![403,404].includes(error.status)) return false;
    clearInterval(clock);clearTimeout(timer);
    try { localStorage.removeItem("sayMoreRoom:"+id); } catch {}
    state=null;seat="";ready=false;
    show("lobby"); $("join").disabled = error.status === 404;
    return true;
  }
  async function refresh(recalibrate=false) {
    const id = room;
    if (!id || document.hidden) return;
    try {
      const data = await request("read");
      if (room !== id || changing) return;
      accept(data,recalibrate); $("notice").textContent = "";
    } catch (error) {
      if (room !== id || changing || unavailable(id,error)) return;
    }
    if (id===room) schedule();
  }
  async function enter(action) {
    const button = $(action === "create" ? "live" : "join"); button.disabled = true;
    try {
      const config = action==="create" ? {pack, mode:$("mode").value, seconds:Number($("seconds").value), hand:deal($("mode").value)} : {};
      const data = await request(action,config);
      localStorage.setItem("sayMoreRoom:" + data.room,"seated");
      if (action === "create") history.pushState(null,"","#room="+data.room);
      room = data.room; index = 0; ready = false; state=null;
      accept(data); $("notice").textContent = ""; schedule();
    } catch(error) { $("notice").textContent = error.message; }
    finally { button.disabled = false; }
  }
  $("live").onclick = () => enter("create");
  $("join").onclick = () => enter("join");
  document.addEventListener("visibilitychange",()=>{
    if (room && !document.hidden) {
      // Some devices suspend performance.now() during sleep. Always replace
      // the old clock sample on return, even when the turn hasn't changed.
      try { if (seat || localStorage.getItem("sayMoreRoom:" + room)) {clearTimeout(timer);refresh(true);} } catch {}
    }
  });
  async function change(action) {
    if (!room) { if (index < size-1) go(hand,index+1); return; }
    if (changing || !ready || (action==="advance" && index>=size-1)) return;
    const id=room;
    changing = true; paint();
    try {
      const data=await request(action,{index,revision:state.revision});
      if (room===id) { accept(data); $("notice").textContent=""; }
    }
    catch (error) { if (room===id) unavailable(id,error); }
    finally { changing = false; if (room===id && seat) { paint();schedule(); } }
  }
  $("pause").onclick = ()=>change(state?.remainingMs!=null ? "resume" : "pause");
  $("restart").onclick = ()=>change("restart");
  function go(cards, turn) {
    const hash=new URLSearchParams({hand:cards.join(","),turn:String(turn+1)});
    if (mode!=="full") hash.set("mode",mode);
    location.hash=hash.toString();
  }
  function render() {
    clearInterval(clock); state=null; mode="full";
    clearTimeout(timer); seat = ""; room = ""; ready = false; index = 0;
    $("notice").textContent = ""; $("manual").hidden = true;
    const query = params();
    if (validRoom(query.get("room"))) {
      room = query.get("room"); show("lobby"); $("join").disabled = false;
      try { if (localStorage.getItem("sayMoreRoom:" + room)) refresh(); } catch {}
      return;
    }
    mode=names.has(query.get("mode")) ? query.get("mode") : "full";
    hand = (query.get("hand") || "").split(",");
    index = Number(query.get("turn")) - 1;
    const valid = hand.length === size && new Set(hand).size === size && hand.every(id => library.has(id))
      && Number.isInteger(index) && index >= 0 && index < size;
    show(valid ? "hand" : "setup");
    $("manual").hidden = true;
    $("notice").textContent = !valid && location.hash ? "This hand link is incomplete or no longer available. Deal a new hand below." : "";
    if (valid) paint();
  }
  function paint() {
    const card = library.get(hand[index]);
    if (!card) { $("notice").textContent = "Unknown card. Refresh the game to update the deck."; return; }
    $("face").className = "card-face category-" + card.category.replace(/[^a-zA-Z0-9]/g, "");
    $("set").textContent = card.set;
    $("code").textContent = card.id;
    $("prompt").textContent = card.prompt;
    const guest = mode==="roulette" ? [...card.id].reduce((n,c)=>n+c.charCodeAt(0),0)%2 : index%2;
    const first = state?.first || (guest ? "Guest":"Host");
    const title = mode!=="full" ? names.get(mode)+" · " : "";
    const turn = title+"Card "+(index+1)+" of "+size+" · "+first+" answers first";
    if ($("turn").textContent!==turn) $("turn").textContent=turn;
    $("clock").hidden = !state?.seconds;
    $("hand").classList.toggle("timed",Boolean(state?.seconds));
    tick();
    $("back").hidden = Boolean(room); $("pass").hidden = !room;
    $("back").disabled = index === 0;
    $("pass").disabled = $("next").disabled = index === size-1 || Boolean(room && (!ready || changing));
    $("next").textContent = index === size-1 ? "Last card" : mode==="roulette" ? "Spin" : "Next card";
    $("invite").textContent = room ? "Share room invite" : "Share this turn";
    $("instructions").textContent = room ? (ready ? "Both seats joined. You are the " + seat.toLowerCase() + ". Next and Pass change both screens." : "Waiting for your friend. Send the room invite to open the second seat.") : "Each person taps Next card on their own screen.";
  }

  $("deal").onsubmit = e => {
    e.preventDefault();
    if (Number($("seconds").value)) return;
    mode=$("mode").value;
    try { go(deal(mode),0); } catch (error) { $("notice").textContent=error.message; }
  };
  $("back").onclick = () => { if (index > 0) go(hand, index - 1); };
  $("next").onclick = $("pass").onclick = () => change("advance");
  $("invite").onclick = async () => {
    if (!["http:", "https:"].includes(location.protocol) || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
      $("notice").textContent = "Open the hosted game to send a link your friend can use.";
      return;
    }
    const url = location.href;
    try {
      if (navigator.share) {
        await navigator.share({title: "Play Say More with me", url});
        return;
      }
    } catch (err) { if (err.name === "AbortError") return; }
    try {
      await navigator.clipboard.writeText(url);
      $("notice").textContent = room ? "Room invite copied." : "Turn link copied. Send it to your friend.";
    } catch {
      $("manual").hidden = false;
      $("address").value = url;
      $("address").select();
      $("notice").textContent = "Copy this link and send it to your friend.";
    }
  };
  window.addEventListener("hashchange", render);
  render();
  capability();
})();
