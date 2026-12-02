(() => {
  const $ = id => document.getElementById(id);
  const questions = window.SAY_MORE_CARDS.filter(c => ["Question", "Expansion"].includes(c.type));
  const library = new Map(questions.map(c => [c.id, c]));
  const size = 6;
  let pack = "", hand = [], index = 0;
  let room = "", seat = "", ready = false, changing = false, timer;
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
    $("availability").textContent = available ? "" : "Live rooms are unavailable here. You can still deal a hand by message.";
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
    let response;
    try { response = await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
      body:JSON.stringify({action,player:credential,room,...extra}),signal:AbortSignal.timeout(8000)}); }
    catch { throw Error("Connection interrupted. Check your connection."); }
    const data = await response.json().catch(()=>({error:"Live rooms unavailable."}));
    if (!response.ok) throw Object.assign(Error(data.error || "Room unavailable."),{status:response.status});
    return data;
  }
  function show(section) {
    for (const id of ["setup","lobby","hand"]) $(id).hidden = id !== section;
  }
  function accept(data) {
    if (data.room !== room || params().get("room") !== room) return;
    hand = data.cards; index = Math.max(index,data.index); seat = data.role; ready = ready || data.ready;
    show("hand"); paint();
  }
  async function refresh() {
    const id = room;
    if (!id || document.hidden) return;
    try {
      const data = await request("read");
      if (room !== id) return;
      accept(data); $("notice").textContent = "";
    } catch (error) {
      if (room !== id) return;
      $("notice").textContent = error.message;
      if ([403,404].includes(error.status)) { show("lobby"); $("join").disabled = error.status === 404; return; }
    }
    if (id === room && index < size-1) { clearTimeout(timer); timer = setTimeout(refresh,2500); }
  }
  async function enter(action) {
    const button = $(action === "create" ? "live" : "join"); button.disabled = true;
    try {
      const data = await request(action,{pack});
      localStorage.setItem("sayMoreRoom:" + data.room,"seated");
      if (action === "create") history.pushState(null,"","#room="+data.room);
      room = data.room; index = 0; ready = false;
      accept(data); $("notice").textContent = ""; clearTimeout(timer); timer = setTimeout(refresh,2000);
    } catch(error) { $("notice").textContent = error.message; }
    finally { button.disabled = false; }
  }
  $("live").onclick = () => enter("create");
  $("join").onclick = () => enter("join");
  document.addEventListener("visibilitychange",()=>{
    if (room && !document.hidden) {
      try { if (seat || localStorage.getItem("sayMoreRoom:" + room)) {clearTimeout(timer);refresh();} } catch {}
    }
  });
  async function advance() {
    if (!room) { if (index < size-1) go(hand,index+1); return; }
    if (changing || !ready || index >= size-1) return;
    changing = true; paint();
    try { accept(await request("advance",{index})); }
    catch (error) { $("notice").textContent = error.message; }
    finally { changing = false; if (room && seat) paint(); }
  }

  function go(cards, turn) {
    location.hash = new URLSearchParams({hand: cards.join(","), turn: String(turn + 1)}).toString();
  }

  function render() {
    clearTimeout(timer); seat = ""; room = ""; ready = false; index = 0;
    $("notice").textContent = ""; $("manual").hidden = true;
    const query = params();
    if (validRoom(query.get("room"))) {
      room = query.get("room"); show("lobby"); $("join").disabled = false;
      try { if (localStorage.getItem("sayMoreRoom:" + room)) refresh(); } catch {}
      return;
    }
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
    $("turn").textContent = `Card ${index + 1} of ${size} · ${index % 2 ? "Guest" : "Host"} answers first`;
    $("back").hidden = Boolean(room); $("pass").hidden = !room;
    $("back").disabled = index === 0;
    $("pass").disabled = $("next").disabled = index === size-1 || Boolean(room && (!ready || changing));
    $("next").textContent = index === size-1 ? "Last card" : "Next card";
    $("invite").textContent = room ? "Share room invite" : "Share this turn";
    $("instructions").textContent = room ? (ready ? "Both seats joined. You are the " + seat.toLowerCase() + ". Next and Pass change both screens." : "Waiting for your friend. Send the room invite to open the second seat.") : "Each person taps Next card on their own screen.";
  }

  $("deal").onsubmit = e => {
    e.preventDefault();
    const pool = questions.filter(c => !pack || c.set === pack);
    const draw = Array.from({length: size}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    go(draw, 0);
  };
  $("back").onclick = () => { if (index > 0) go(hand, index - 1); };
  $("next").onclick = advance;
  $("pass").onclick = advance;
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
