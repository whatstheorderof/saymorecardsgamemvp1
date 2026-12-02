(() => {
  const colours = {cream:"#f6eddf", sage:"#d4e8df", sky:"#d6e9f6", lilac:"#e7ddf4", rose:"#f6dce2"};
  const root = document.documentElement;
  function read(key) { try { return localStorage.getItem("sayMore:" + key); } catch { return null; } }
  function save(key,value) { try { localStorage.setItem("sayMore:" + key,value); } catch {} }
  function apply(name) {
    const colour = Object.hasOwn(colours,name) ? name : "cream";
    root.style.setProperty("--table-colour",colours[colour]);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content",colours[colour]);
    return colour;
  }
  const initial = apply(read("background"));
  document.addEventListener("DOMContentLoaded",() => {
    const holder = document.querySelector("[data-background-picker]");
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Background";
    const group = document.createElement("fieldset");
    group.className = "colour-options";
    group.setAttribute("aria-label","Table background colour");
    for (const [name,hex] of Object.entries(colours)) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "radio"; input.name = "table-colour"; input.value = name;
      input.checked = name === initial;
      const title = name[0].toUpperCase()+name.slice(1);
      input.setAttribute("aria-label",title); label.title = title;
      label.style.setProperty("--swatch",hex);
      input.onchange = () => { apply(name); save("background",name); };
      label.append(input); group.append(label);
    }
    details.append(summary,group); holder.append(details);
    for (const panel of document.querySelectorAll("[data-disclosure]")) {
      const key = panel.dataset.disclosure;
      panel.open = read(key) === "open";
      panel.addEventListener("toggle",() => save(key,panel.open ? "open" : "closed"));
    }
  });
})();
