(() => {
  const themes = [
    ["Dating and relationships", {"Potential Partners":"Compatibility, intentions and expectations", "First Date":"Meaningful small talk", "Second Date":"Getting to know each other", "Third Date":"Honest relationship talk", "Couples Edition":"Partners, love and closeness", "After Dark":"Late-night conversations"}],
    ["Friends and family", {"Friendship Edition":"Reconnecting with friends", "Best Friends":"Shared history and chosen family", "Family Edition":"Across generations", Siblings:"Brothers, sisters and growing up", "Parent & Child":"Parents and children", "Dinner Party":"Hosting and table talk"}],
    ["Work and interviews", {"Personal Feedback":"Giving and receiving feedback", "Actor Interviews":"Acting, auditions and performance", "Strangers on Camera":"Filmed interviews", "Teams Edition":"Colleagues, coworkers and team building", "Creative Minds":"Ideas and collaboration"}],
    ["Reflection and growth", {"Healing Edition":"Care and recovery", "Life Transitions":"Change and new chapters", "Self-Discovery":"Identity and reflection", "Teens & Young Adults":"Growing up and finding your voice"}],
    ["Around the table", {"Base Deck":"Icebreakers, connection and playful challenges", "Community Edition":"Groups and belonging", "Facilitator Edition":"Guided group discussions"}]
  ];
  const entries = themes.flatMap(([theme, sets]) => Object.entries(sets).map(([name, description]) => ({theme,name,description}))).concat(window.SAY_MORE_PACKS);
  entries.sort((a,b) => Number(b.theme === "Getting to know each other") - Number(a.theme === "Getting to know each other"));
  const counts = window.SAY_MORE_COUNTS.bySet;
  const dialog = document.createElement("dialog");
  dialog.id = "picker";
  dialog.setAttribute("aria-labelledby", "pickerTitle");
  dialog.innerHTML = '<header><h2 id="pickerTitle">Choose a pack</h2><form method="dialog"><button class="secondary-button" aria-label="Close pack picker">&#215;</button></form></header><input id="packSearch" type="search" aria-label="Search packs" placeholder="Search packs or topics" autocomplete="off"><div id="packResults"></div>';
  document.body.append(dialog);
  const search = dialog.querySelector("input");
  const results = dialog.querySelector("#packResults");
  const views = [["list","List","list"],["tiles","Tiles","layout-grid"],["az","A–Z","arrow-down-a-z"]];
  let view = "list";
  try { const saved = localStorage.getItem("sayMorePackView"); if (views.some(([id]) => id === saved)) view = saved; } catch {}
  const switcher = document.createElement("div");
  switcher.className = "pack-views";
  switcher.setAttribute("role","radiogroup");
  switcher.setAttribute("aria-label","Pack view");
  for (const [id,title,icon] of views) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio"; input.name = "pack-view"; input.value = id; input.checked = id === view;
    const img = document.createElement("img"); img.src = "assets/lucide/"+icon+".svg"; img.alt = "";
    label.append(input,img,title); switcher.append(label);
    input.onchange = () => {
      view = id;
      try { localStorage.setItem("sayMorePackView",id); } catch {}
      render();
    };
  }
  results.before(switcher);
  const tones = [["#96523e","#fff1e9"],["#3e7365","#eff8f3"],["#47748a","#eef6fa"],["#795d88","#f7f0f7"],["#87723f","#faf5e5"]];
  const groupsInOrder = [...new Set(entries.map(p => p.theme))];
  const key = "sayMoreRecentPacks";
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(key) || "[]").filter(name => counts[name]).slice(0,3); } catch {}
  let config;
  const normalize = text => text.toLowerCase().replace(/[-&:]/g, " ");
  function render() {
    results.replaceChildren();
    results.dataset.view = view;
    const words = normalize(search.value.trim()).split(/\s+/);
    const matches = entries.filter(p => words.every(w => normalize([p.theme,p.name,p.description].join(" ")).includes(w)));
    const groups = new Map();
    if (view !== "az" && !search.value.trim() && recent.length) groups.set("Recent packs",recent.map(name => entries.find(p => p.name === name)).filter(Boolean));
    if (config.defaultLabel && normalize(config.defaultLabel).includes(normalize(search.value.trim()))) groups.set("",[{name:"",description:config.defaultLabel}]);
    if (view === "az") matches.sort((a,b) => a.name.localeCompare(b.name,"en"));
    for (const p of matches) {
      if (view !== "az" && !search.value.trim() && recent.includes(p.name)) continue;
      const group = view === "az" ? p.name[0].toUpperCase() : p.theme;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(p);
    }
    for (const [title,packs] of groups) {
      const section = document.createElement("section");
      if (title) {const h = document.createElement("h3"); h.textContent = title; section.append(h);}
      for (const p of packs) {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.pack = p.name;
        const selected = config.active === p.name;
        b.setAttribute("aria-pressed",String(selected));
        b.textContent = (p.name || p.description) + (selected ? " ✓" : "");
        if (p.name) {
          const [accent,paper] = tones[groupsInOrder.indexOf(p.theme) % tones.length];
          b.style.setProperty("--pack-accent",accent); b.style.setProperty("--pack-paper",paper);
          const count = document.createElement("small"); count.className = "pack-count"; count.textContent = counts[p.name]+" cards";
          const sub = document.createElement("small"); sub.className = "pack-description"; sub.textContent = p.description+" · "+count.textContent;
          b.append(sub,count);
        }
        section.append(b);
      }
      results.append(section);
    }
    if (!groups.size) results.textContent = "No packs found. Try another topic.";
    results.scrollTop = 0;
  }
  search.oninput = render;
  results.onclick = e => {
    const b = e.target.closest("button[data-pack]");
    if (!b) return;
    const name = b.dataset.pack;
    if (name) {
      recent = [name,...recent.filter(n => n !== name)].slice(0,3);
      try { localStorage.setItem(key,JSON.stringify(recent)); } catch {}
    }
    dialog.close(); config.choose(name);
  };
  window.choosePack = options => {
    config = options; search.value = ""; render(); dialog.showModal();
    (matchMedia("(pointer: coarse)").matches ? dialog.querySelector("header button") : search).focus();
  };
})();
