(() => {
  const $ = id => document.getElementById(id);
  const questions = window.SAY_MORE_CARDS.filter(c => ["Question", "Expansion"].includes(c.type));
  const library = new Map(questions.map(c => [c.id, c]));
  const size = 6;
  const options = ["Mixed packs", ...new Set(questions.map(c => c.set))];
  for (const name of options) $("pack").add(new Option(name, name));
  let hand = [], index = 0;

  function go(cards, turn) {
    location.hash = new URLSearchParams({hand: cards.join(","), turn: String(turn + 1)}).toString();
  }

  function render() {
    const params = new URLSearchParams(location.hash.slice(1));
    hand = (params.get("hand") || "").split(",");
    index = Number(params.get("turn")) - 1;
    const valid = hand.length === size && new Set(hand).size === size && hand.every(id => library.has(id))
      && Number.isInteger(index) && index >= 0 && index < size;
    $("setup").hidden = valid;
    $("hand").hidden = !valid;
    $("manual").hidden = true;
    $("notice").textContent = !valid && location.hash ? "This hand link is incomplete or no longer available. Deal a new hand below." : "";
    if (!valid) return;
    const card = library.get(hand[index]);
    $("face").className = "card-face category-" + card.category.replace(/[^a-zA-Z0-9]/g, "");
    $("set").textContent = card.set;
    $("code").textContent = card.id;
    $("prompt").textContent = card.prompt;
    $("turn").textContent = `Card ${index + 1} of ${size} · ${index % 2 ? "Guest" : "Host"} answers first`;
    $("back").disabled = index === 0;
    $("next").disabled = index === size - 1;
    $("next").textContent = index === size - 1 ? "Last card" : "Next card";
  }

  $("deal").onsubmit = e => {
    e.preventDefault();
    const pool = questions.filter(c => $("pack").selectedIndex === 0 || c.set === $("pack").value);
    const draw = Array.from({length: size}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    go(draw, 0);
  };
  $("back").onclick = () => { if (index > 0) go(hand, index - 1); };
  $("next").onclick = () => { if (index < size - 1) go(hand, index + 1); };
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
      $("notice").textContent = "Turn link copied. Send it to your friend.";
    } catch {
      $("manual").hidden = false;
      $("address").value = url;
      $("address").select();
      $("notice").textContent = "Copy this link and send it to your friend.";
    }
  };
  window.addEventListener("hashchange", render);
  render();
})();
