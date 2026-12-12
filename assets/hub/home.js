(() => {
  "use strict";

  const themeKey = "jlpt_n3_theme";
  const themePicker = document.getElementById("hub-theme");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const themes = { dark: "#131a1c", light: "#f8f5ed", paper: "#eee4d0" };
  const menu = document.getElementById("btn-mobile-menu");
  const navigation = document.getElementById("site-nav");

  function applyTheme(theme) {
    if (!Object.hasOwn(themes, theme)) return;
    document.documentElement.dataset.theme = theme;
    themePicker.value = theme;
    themeColor.content = themes[theme];
  }

  applyTheme(document.documentElement.dataset.theme);
  themePicker.addEventListener("change", () => {
    applyTheme(themePicker.value);
    try { localStorage.setItem(themeKey, themePicker.value); } catch {}
  });

  function showMenu(open) {
    navigation.classList.toggle("is-open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Tutup navigasi" : "Buka navigasi");
  }

  document.documentElement.classList.add("js");
  menu.addEventListener("click", () => showMenu(menu.getAttribute("aria-expanded") !== "true"));
  navigation.addEventListener("click", (event) => {
    if (event.target.closest("a") && menu.getAttribute("aria-expanded") === "true") {
      showMenu(false);
      const section = document.getElementById(event.target.closest("a").hash.slice(1));
      if (section) {
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      showMenu(false);
      menu.focus();
    }
  });

  const countFormatter = new Intl.NumberFormat("id-ID");
  function updateBookProgress(id, count) {
    const bar = document.getElementById(id + "-prog-fill");
    const text = document.getElementById(id + "-prog-text");
    const value = Math.min(bar.max, count);
    bar.value = value;
    text.textContent = countFormatter.format(value) + " / " + countFormatter.format(bar.max);
  }

  function readBookProgress() {
    try {
      const mori = JSON.parse(localStorage.getItem("jlpt_n3_vocab_checked"));
      updateBookProgress("mori", Array.isArray(mori) ? mori.length : 0);
    } catch {}
    try {
      const tango = JSON.parse(localStorage.getItem("n3_tango_2000_id_v1"));
      updateBookProgress("tango", tango?.known ? Object.keys(tango.known).length : 0);
    } catch {}
  }

  readBookProgress();
  window.addEventListener("pageshow", readBookProgress);
  window.addEventListener("storage", (event) => {
    if (event.key === themeKey) applyTheme(event.newValue || "light");
    if (!event.key || event.key === "jlpt_n3_vocab_checked" || event.key === "n3_tango_2000_id_v1") readBookProgress();
  });

  if (location.protocol === "file:") {
    document.querySelectorAll("a[data-book-link]").forEach((link) => {
      link.href = link.dataset.bookLink.replace(/\/(?=[?#]|$)/, "/index.html");
    });
  }
})();
