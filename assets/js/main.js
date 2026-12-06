/* Laternwerk Studio – gemeinsame Skripte (Warenkorb, Cookie-Einwilligung, Two-Click-Einbindung)
   Alle Prozesse sind gemockt: Es werden keine Daten an einen Server übertragen. */
(function () {
  "use strict";

  /* ---------- sicherer Zugriff auf localStorage ---------- */
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* z. B. privater Modus */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  window.LW = window.LW || {};
  LW.store = store;

  /* ---------- Produkte & Warenkorb (funktional notwendig) ---------- */
  LW.products = {
    "vollversion": { name: "Laternwerk – Vollversion (PC & Browser)", price: 7.99 },
    "soundtrack": { name: "Soundtrack „Dächer bei Nacht“ (MP3 & FLAC)", price: 2.99 },
    "bundle": { name: "Bundle: Vollversion + Soundtrack", price: 9.99 }
  };
  LW.euro = n => n.toLocaleString("de-AT", { style: "currency", currency: "EUR" });
  LW.cart = {
    items() { return store.get("lw_cart", []); },
    save(list) { store.set("lw_cart", list); LW.updateCount(); },
    add(id) { const l = this.items(); if (!l.includes(id)) l.push(id); this.save(l); },
    remove(id) { this.save(this.items().filter(x => x !== id)); },
    clear() { this.save([]); },
    total() { return this.items().reduce((s, id) => s + (LW.products[id] ? LW.products[id].price : 0), 0); }
  };
  LW.updateCount = function () {
    const n = LW.cart.items().length;
    document.querySelectorAll("[data-cart-count]").forEach(el => {
      el.textContent = n;
    });
    document.querySelectorAll("[data-cart-label]").forEach(el => {
      el.textContent = n === 1 ? "1 Artikel im Warenkorb" : n + " Artikel im Warenkorb";
    });
  };

  /* „In den Warenkorb“-Buttons */
  document.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-add]");
    if (!btn) return;
    const id = btn.getAttribute("data-add");
    LW.cart.add(id);
    const live = document.getElementById("live-region");
    if (live) live.textContent = LW.products[id].name + " wurde in den Warenkorb gelegt.";
    btn.textContent = "Im Warenkorb ✓";
  });

  /* ---------- Cookie-Einwilligung (§ 165 Abs 3 TKG 2021) ---------- */
  const CONSENT_KEY = "lw_consent";
  const banner = document.getElementById("cookie-banner");
  function applyConsent(c) {
    if (c && c.statistik) LW.startAnalytics();
  }
  LW.startAnalytics = function () {
    /* Mock: Hier würde das selbst gehostete Matomo geladen. Es wird nichts übertragen. */
    if (LW._analytics) return;
    LW._analytics = true;
    console.info("[Mock] Statistik (Matomo, selbst gehostet, IP-Anonymisierung) aktiviert – keine echte Übertragung.");
  };
  function showBanner(focus) {
    if (!banner) return;
    banner.hidden = false;
    const c = store.get(CONSENT_KEY, null);
    const cb = document.getElementById("consent-statistik");
    if (cb) cb.checked = !!(c && c.statistik);
    const h = banner.querySelector("h2");
    if (h && focus === true) { h.setAttribute("tabindex", "-1"); window.scrollTo(0, 0); h.focus(); }
  }
  function saveConsent(statistik) {
    store.set(CONSENT_KEY, { notwendig: true, statistik: !!statistik, datum: new Date().toISOString(), version: 1 });
    if (banner) banner.hidden = true;
    if (!statistik && LW._analytics) { LW._analytics = false; console.info("[Mock] Statistik deaktiviert."); }
    applyConsent(store.get(CONSENT_KEY, null));
    const live = document.getElementById("live-region");
    if (live) live.textContent = "Ihre Cookie-Einstellungen wurden gespeichert.";
  }
  if (banner) {
    banner.addEventListener("click", function (e) {
      const a = e.target.getAttribute("data-consent");
      if (!a) return;
      if (a === "all") saveConsent(true);
      if (a === "necessary") saveConsent(false);
      if (a === "save") saveConsent(document.getElementById("consent-statistik").checked);
      if (a === "details") {
        const box = document.getElementById("cookie-options");
        box.hidden = !box.hidden;
        e.target.setAttribute("aria-expanded", String(!box.hidden));
      }
    });
    const existing = store.get(CONSENT_KEY, null);
    if (!existing) showBanner(); else applyConsent(existing);
  }
  document.querySelectorAll("[data-open-cookies]").forEach(b => b.addEventListener("click", () => showBanner(true)));

  /* ---------- Two-Click-Einbindung externer Bilder ---------- */
  document.querySelectorAll("[data-embed-src]").forEach(function (box) {
    const btn = box.querySelector("button");
    btn.addEventListener("click", function () {
      const img = document.createElement("img");
      img.src = box.getAttribute("data-embed-src");
      img.alt = box.getAttribute("data-embed-alt");
      img.className = "shot";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      box.replaceWith(img);
      img.setAttribute("tabindex", "-1");
      img.focus();
    });
  });

  LW.updateCount();
})();
