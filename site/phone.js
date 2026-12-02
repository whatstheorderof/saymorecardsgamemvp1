(() => {
  const screen = window.phoneLayout;
  const root = document.documentElement;
  const sheet = document.querySelector("#phoneSheet");
  const content = sheet.querySelector(".sheet-scroll");
  const title = document.querySelector("#sheetTitle");
  const packs = document.querySelector("#phonePacks");
  const guidePanel = document.querySelector("#guide");
  const historyPanel = document.querySelector(".side-panel");
  const extra = document.querySelector(".more-actions");
  const history = historyPanel.querySelector("details");
  const moved = [];

  // Keep the original controls and event handlers when rotating or resizing.
  function move(node, target, section) {
    const anchor = document.createComment("phone layout");
    node.before(anchor);
    moved.push([node,anchor]);
    node.dataset.sheetGroup = section;
    target.append(node);
  }
  function layout() {
    root.classList.toggle("phone-table",screen.matches);
    if (screen.matches && !moved.length) {
      move(document.querySelector("#softerCard"),extra.querySelector(".extra-tools"),"action");
      move(extra,content,"actions");
      move(document.querySelector(".table-settings"),content,"settings");
      move(document.querySelector(".control-panel"),content,"modes");
      move(document.querySelector("#startSession").closest("details"),content,"session");
      move(historyPanel,content,"history");
      move(guidePanel,content,"help");
      if (!state.current && state.mode.id !== "roulette") drawCard();
      window.scrollTo({top:0,behavior:"instant"});
    } else if (!screen.matches && moved.length) {
      if (sheet.open) sheet.close();
      for (const [node,anchor] of moved.splice(0).reverse()) {
        anchor.replaceWith(node);
        delete node.dataset.sheetGroup;
      }
    }
  }
  function openSheet(view) {
    sheet.dataset.view = view;
    title.textContent = {more:"More",help:"How to play",history:"History"}[view];
    if (view === "help") guidePanel.open = true;
    if (view === "history") history.open = true;
    sheet.showModal();
    content.scrollTop = 0;
  }
  document.querySelectorAll("[data-phone-view]").forEach(b => {
    b.setAttribute("aria-haspopup","dialog");
    b.onclick = () => openSheet(b.dataset.phoneView);
  });
  packs.onclick = () => {
    if (!state.isShuffling) openGamePicker(document.querySelector("#playingPack"));
  };
  let start;
  const face = document.querySelector("#cardFace");
  face.addEventListener("pointerdown", e => {
    start = screen.matches && e.pointerType === "touch" && e.isPrimary &&
      e.clientX > 28 && e.clientX < innerWidth-28 ? [e.pointerId,e.clientX,e.clientY] : null;
  });
  face.addEventListener("pointercancel", () => { start = null; });
  face.addEventListener("pointerup", e => {
    if (!start || e.pointerId !== start[0]) return;
    const dx = e.clientX-start[1], dy = e.clientY-start[2];
    start = null;
    if (!screen.matches || state.isShuffling || Math.abs(dx)<75 || Math.abs(dx)<2*Math.abs(dy) || getSelection()?.toString()) return;
    if (dx<0) drawCard(); else if (state.history.length>1) previousCard();
  });
  const reduce = matchMedia("(prefers-reduced-motion:reduce)");
  new MutationObserver(() => {
    if (screen.matches && !state.isShuffling && !reduce.matches) {
      face.animate([{transform:"translateY(3px)",opacity:.84},{transform:"none",opacity:1}],{duration:150,easing:"ease-out"});
    }
  }).observe(els.cardId,{childList:true});
  sheet.addEventListener("click",e => {
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect();
      if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) sheet.close();
    }
    if (e.target.closest(".extra-tools button,#startSession,#gotIt,#historyList button,.mode-button")) sheet.close();
  });
  screen.addEventListener("change",layout);
  layout();
})();
