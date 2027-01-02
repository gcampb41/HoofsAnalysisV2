(() => {
  const raceJump = document.getElementById("race-jump");
  raceJump.disabled = false;
  raceJump.addEventListener("change", () => {
    if (raceJump.value) window.location.assign(raceJump.value);
  });

  const dialog = document.getElementById("report-filters");
  if (dialog) {
    const trigger = document.getElementById("filter-trigger");
    const modelOptions = Array.from(dialog.querySelectorAll('input[type="checkbox"]'));
    const [course, overall, first, topThree] = dialog.querySelectorAll(".filter-field select");
    const mode = document.getElementById("cons-mode");
    const raceLinks = Array.from(document.querySelectorAll(".index-race"));
    const meetings = Array.from(document.querySelectorAll(".meeting-card"));
    const meetingTabs = Array.from(document.querySelectorAll(".meeting-tabs a"));
    const originalOptions = Array.from(raceJump.children, (node) => node.cloneNode(true));
    const count = document.getElementById("filtered-race-count");
    const filterBadge = document.getElementById("active-filter-count");
    const noRaces = document.getElementById("no-races-message");
    const hasModal = typeof dialog.showModal === "function";
    trigger.hidden = false;

    function updateRaces() {
      const activeModels = modelOptions.filter((control) => control.checked);
      const thresholds = [
        [overall.value, "confidence"],
        [first.value, "top1Confidence"],
        [topThree.value, "top3Confidence"],
      ];
      const available = new Set();
      for (const race of raceLinks) {
        const meetsThresholds = thresholds.every(([minimum, key]) =>
          !minimum || Number(race.dataset[key]) >= Number(minimum)
        );
        const modelMatches = activeModels.map((input) =>
          race.getAttribute(`data-${input.id}`) === "1"
        );
        const agrees = !modelMatches.length || (
          mode.value === "all" ? modelMatches.every(Boolean) : modelMatches.some(Boolean)
        );
        race.hidden = !((!course.value || course.value === race.dataset.course) && meetsThresholds && agrees);
        if (!race.hidden) available.add(race.querySelector("a").getAttribute("href"));
      }

      const visibleMeetings = new Set();
      for (const meeting of meetings) {
        const matches = meeting.querySelectorAll(".index-race:not([hidden])").length;
        meeting.hidden = !matches;
        meeting.querySelector("h2 span").textContent = `${matches} ${matches === 1 ? "race" : "races"}`;
        if (matches) visibleMeetings.add(`#${meeting.id}`);
      }
      for (const tab of meetingTabs) tab.hidden = !visibleMeetings.has(tab.getAttribute("href"));

      // Rebuild the native picker because some mobile browsers still list hidden options.
      raceJump.replaceChildren(...originalOptions.map((node) => node.cloneNode(true)));
      for (const group of raceJump.querySelectorAll("optgroup")) {
        for (const option of Array.from(group.children)) {
          if (!available.has(option.value)) option.remove();
        }
        if (!group.children.length) group.remove();
      }
      raceJump.disabled = available.size === 0;
      noRaces.hidden = available.size !== 0;
      count.textContent = `${available.size} ${available.size === 1 ? "race" : "races"}`;
      const active = thresholds.filter(([value]) => Boolean(value)).length
        + Number(Boolean(course.value)) + activeModels.length;
      filterBadge.hidden = active === 0;
      filterBadge.textContent = active;
      trigger.setAttribute("aria-label", active ? `Filters, ${active} active` : "Filters");
    }

    function restoreNavigation() {
      document.body.classList.remove("report-filters-open");
      trigger.setAttribute("aria-expanded", "false");
      trigger.focus({ preventScroll: true });
    }

    function closeFilters() {
      if (hasModal) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
        restoreNavigation();
      }
    }

    trigger.addEventListener("click", () => {
      if (dialog.open) {
        closeFilters();
        return;
      }
      if (hasModal) {
        dialog.showModal();
        document.body.classList.add("report-filters-open");
      } else {
        dialog.classList.add("report-filters-inline");
        dialog.setAttribute("open", "");
        dialog.querySelector("[data-close-filters]").focus();
      }
      trigger.setAttribute("aria-expanded", "true");
    });
    dialog.addEventListener("close", restoreNavigation);
    dialog.addEventListener("click", (event) => {
      if (hasModal && event.target === dialog) closeFilters();
    });
    for (const button of dialog.querySelectorAll("[data-close-filters]")) {
      button.addEventListener("click", closeFilters);
    }
    dialog.addEventListener("change", updateRaces);
    document.getElementById("reset-filters").addEventListener("click", () => {
      for (const select of dialog.querySelectorAll("select")) select.selectedIndex = 0;
      for (const control of modelOptions) control.checked = false;
      updateRaces();
    });
  }

  function showRaceContext(anchor, move) {
    const target = document.getElementById(anchor);
    if (!target?.matches(".companion-table tr, .race-context")) return;
    target.closest(".race-context").open = true;
    const table = target.closest(".companion-table-wrap");
    if (table) table.scrollLeft = 0;
    if (move) target.scrollIntoView({ block: "start", inline: "nearest" });
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest(".runner-link, .race-context-link");
    if (link) showRaceContext(link.hash.slice(1), false);
  });
  window.addEventListener("hashchange", () => showRaceContext(window.location.hash.slice(1), false));
  if (window.location.hash) showRaceContext(window.location.hash.slice(1), true);

  for (const button of document.querySelectorAll(".field-columns")) {
    const table = document.getElementById(button.getAttribute("aria-controls"));
    table.classList.add("is-compact");
    button.hidden = false;
    button.addEventListener("click", () => {
      const compact = table.classList.toggle("is-compact");
      button.setAttribute("aria-expanded", String(!compact));
      button.textContent = compact ? "More columns" : "Fewer columns";
      if (compact) table.scrollLeft = 0;
    });
  }

  function enableSort(table, selector, score) {
    const body = table.tBodies[0];
    for (const button of table.querySelectorAll(selector)) {
      button.addEventListener("click", () => {
        const heading = button.closest("th");
        const ascending = heading.getAttribute("aria-sort") === "descending";
        const direction = ascending ? 1 : -1;
        const rows = Array.from(body.rows);
        rows.sort((a, b) => direction * (score(a, button) - score(b, button))
          || Number(a.dataset.rank) - Number(b.dataset.rank));
        for (const previous of table.querySelectorAll("[aria-sort]")) previous.removeAttribute("aria-sort");
        heading.setAttribute("aria-sort", ascending ? "ascending" : "descending");
        for (const row of rows) body.appendChild(row);
      });
    }
  }

  for (const table of document.querySelectorAll(".field-table")) {
    enableSort(table, ".field-factor-sort", (row) => Number(row.dataset.factorScore));
  }
  for (const panel of document.querySelectorAll(".factor-compare")) {
    const focus = panel.querySelector(".factor-focus");
    focus.addEventListener("change", () => {
      for (const cell of panel.querySelectorAll(".metric-col")) {
        const show = focus.value === "all" || cell.classList.contains(`metric-${focus.value}`);
        cell.classList.toggle("metric-hidden", !show);
      }
    });
    enableSort(panel.querySelector(".factor-matrix"), ".matrix-sort", (row, button) => {
      const column = button.dataset.column;
      if (column === "factor") return Number(row.dataset.factorScore);
      if (column === "rank") return Number(row.dataset.rank);
      return Number(row.querySelector(`.metric-${column}`).dataset.score);
    });
  }
})();
