import { initUIMode } from "./uiMode.js";

initUIMode({
  name: "theme",
  values: ["light", "dark"],
  defaultValue: "light",
  storageKey: "theme",
  button: document.getElementById("darkModeToggle")
});

function filterProjects(filter) {
  const items = document.querySelectorAll(".project-row");

  const activeTags = filter ? filter.split(" ") : null;

  items.forEach(el => {
    if (!activeTags) {
      el.classList.remove("is-dim");
      return;
    }

    const tags = el.dataset.tags.split(",");
    const match = activeTags.some(tag => tags.includes(tag));
    el.classList.toggle("is-dim", !match);
  });

  document.querySelectorAll(".nav-link[data-filter]").forEach(link => {
    const linkTag = link.dataset.filter || null;
    link.classList.toggle("is-active", linkTag === filter);
  });
}

document.querySelectorAll("[data-filter]").forEach(btn => {
  btn.addEventListener("click", () => {
    const tag = btn.dataset.filter || null;
    filterProjects(tag);
  });
});

(() => {
  function getTagFromURL() {
    const params = new URLSearchParams(window.location.search);
    return params.get("tag") || "projects";
  }

  function rowHasTag(row, tag) {
    const tags = (row.dataset.tags || "")
      .split(",")
      .map(t => t.trim());
    return tags.includes(tag);
  }

  function applyFilter(tag) {
    document.querySelectorAll(".project-row").forEach(row => {
      const show =
        tag === "projects"
          ? rowHasTag(row, "projects")
          : rowHasTag(row, tag);

      row.style.display = show ? "" : "none";
    });
  }

  function updateActiveNav(tag) {
    document.querySelectorAll(".nav-link").forEach(a => {
      const url = new URL(a.href, window.location.origin);
      a.classList.toggle("is-active", url.searchParams.get("tag") === tag);
    });
  }

  function applyAll() {
    const tag = getTagFromURL();
    applyFilter(tag);
    updateActiveNav(tag);
  }

  // apply on load
  applyAll();

  // re-apply on back/forward navigation
  window.addEventListener("popstate", applyAll);

  const btn = document.querySelector(".nav-toggle");
  const menu = document.querySelector("#site-nav");
  if (!btn || !menu) return;

  btn.addEventListener("click", () => {
    const open = menu.classList.toggle("is-open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // close menu when a link is clicked (optional but usually nicer)
  menu.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    menu.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
  });
})();