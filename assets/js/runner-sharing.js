(() => {
  const date = document.body.dataset.shortlistDate;
  const storageKey = `hoofs-shortlist-${date}`;
  const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
  const toggles = Array.from(document.querySelectorAll("[data-shortlist-id]"));
  const counts = Array.from(document.querySelectorAll("[data-shortlist-count]"));
  const data = document.getElementById("shortlist-data");
  const entries = data ? JSON.parse(data.textContent) : null;
  const status = document.createElement("div");
  status.className = "runner-share-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-atomic", "true");
  document.body.appendChild(status);
  let saved = readSaved();
  let toastTimer;

  function readSaved() {
    try {
      const current = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return new Set(Array.isArray(current) ? current.filter(validId) : []);
    } catch (_) {
      return new Set();
    }
  }

  function updateToggles() {
    for (const button of toggles) {
      const selected = saved.has(button.dataset.shortlistId);
      const verb = selected ? "Remove" : "Add";
      const direction = selected ? "from" : "to";
      button.setAttribute("aria-label", `${verb} ${button.dataset.horse} ${direction} shortlist`);
      button.setAttribute("aria-pressed", String(selected));
      button.title = `${verb} ${direction} shortlist`;
      button.firstElementChild.textContent = selected ? "✓" : "+";
      button.hidden = false;
    }
    for (const count of counts) {
      count.textContent = saved.size;
      count.hidden = !saved.size;
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(saved)));
    } catch (_) {
      // The current page can still keep a shortlist if browser storage is blocked.
    }
    updateToggles();
  }

  function announce(message) {
    status.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { status.textContent = ""; }, 3000);
  }

  function manualCopy(url) {
    const dialog = document.createElement("dialog");
    if (typeof dialog.showModal !== "function") {
      window.prompt("Copy this link", url);
      return;
    }
    dialog.className = "runner-copy-dialog";
    dialog.setAttribute("aria-labelledby", "runner-copy-label");
    dialog.innerHTML = `
      <label id="runner-copy-label" for="runner-copy-url">Copy this link</label>
      <input id="runner-copy-url" type="url" readonly>
      <form method="dialog"><button>Close</button></form>
    `;
    const input = dialog.querySelector("input");
    input.value = url;
    document.body.appendChild(dialog);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();
    input.focus();
    input.select();
  }

  async function share(url, title) {
    const details = { title, url };
    try {
      if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(details))) {
        await navigator.share(details);
        return;
      }
    } catch (error) {
      if (error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      announce("Link copied");
    } catch (_) {
      manualCopy(url);
    }
  }

  for (const button of toggles) {
    button.addEventListener("click", () => {
      const id = button.dataset.shortlistId;
      const wasSelected = saved.delete(id);
      if (!wasSelected) saved.add(id);
      save();
      announce(wasSelected ? "Removed from shortlist" : "Added to shortlist");
    });
  }
  updateToggles();

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-share-url]");
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    share(link.dataset.shareUrl, link.dataset.shareTitle);
  });

  if (entries) {
    const list = document.getElementById("shortlist-entries");
    const title = document.querySelector("h1");
    const empty = document.getElementById("shortlist-empty");
    const shareButton = document.getElementById("share-shortlist");
    let displayed = [];

    function renderShortlist() {
      const hash = new URLSearchParams(location.hash.slice(1));
      const shared = hash.has("runners");
      const ids = shared ? new Set(hash.get("runners").split(",")) : saved;
      displayed = Array.from(ids).filter((id) => validId(id) && Object.hasOwn(entries, id));
      title.textContent = shared ? "Shared shortlist" : "Your shortlist";
      list.replaceChildren();
      for (const id of displayed) {
        const detail = entries[id];
        const item = document.createElement("li");
        const copy = document.createElement("div");
        const link = document.createElement("a");
        link.href = `../${detail.route}`;
        link.textContent = detail.horse;
        const note = document.createElement("small");
        note.textContent = [detail.course, detail.off, `Hoofs #${detail.rank}`, detail.status].filter(Boolean).join(" · ");
        copy.append(link, note);
        item.appendChild(copy);
        if (!shared) {
          const remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "×";
          remove.setAttribute("aria-label", `Remove ${detail.horse} from shortlist`);
          remove.addEventListener("click", () => {
            saved.delete(id);
            save();
            renderShortlist();
            announce("Removed from shortlist");
            list.querySelector("button")?.focus();
          });
          item.appendChild(remove);
        }
        list.appendChild(item);
      }
      empty.textContent = shared ? "This shared shortlist has no runners in this report." :
        "Add runners using the shortlist button beside their names on a race page.";
      empty.hidden = displayed.length > 0;
      shareButton.hidden = !displayed.length;
    }

    shareButton.addEventListener("click", () => {
      const url = new URL(shareButton.dataset.publicUrl);
      url.hash = `runners=${displayed.join(",")}`;
      share(url.href, "Hoofs Racing shortlist");
    });
    window.addEventListener("hashchange", renderShortlist);
    window.addEventListener("storage", (event) => {
      if (event.key === storageKey) {
        saved = readSaved();
        renderShortlist();
      }
    });
    renderShortlist();
  }
  window.addEventListener("pageshow", () => {
    if (toggles.length || counts.length) {
      saved = readSaved();
      updateToggles();
    }
  });
})();
