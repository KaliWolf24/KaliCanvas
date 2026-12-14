(function () {
  "use strict";

  function legacyCopy(value) {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function initCopy() {
    document.querySelectorAll("[data-copy]").forEach((button) => {
      const status = document.createElement("span");
      status.className = "sr-only";
      status.setAttribute("role", "status");
      button.insertAdjacentElement("afterend", status);
      button.addEventListener("click", async () => {
        const value = button.getAttribute("data-copy") || "";
        const label = button.getAttribute("data-copied") || "Copied";
        const previous = button.textContent;
        let ok = false;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(value);
            ok = true;
          }
        } catch (error) {
          ok = false;
        }
        if (!ok) ok = legacyCopy(value);
        status.textContent = ok ? label : "Select the text and copy it.";
        if (ok) button.textContent = label;
        window.setTimeout(() => {
          button.textContent = previous;
          status.textContent = "";
        }, 1600);
      });
    });
  }

  function initShare() {
    const button = document.querySelector("[data-share]");
    if (!button || !navigator.share) return;
    button.hidden = false;
    button.addEventListener("click", async () => {
      const status = document.querySelector("[data-share-status]");
      try {
        await navigator.share({
          title: button.getAttribute("data-share-title") || document.title,
          url: button.getAttribute("data-share-url") || window.location.href,
        });
      } catch (error) {
        if (error && error.name === "AbortError") return;
        if (status) status.textContent = "Copy the link instead.";
      }
    });
  }

  function initMenu() {
    const menu = document.querySelector("details.menu");
    if (!menu) return;
    document.addEventListener("pointerdown", (event) => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        const summary = menu.querySelector("summary");
        if (summary) summary.focus();
      }
    });
  }

  function initMarket() {
    const root = document.querySelector("[data-market]");
    const query = document.getElementById("q");
    const type = document.getElementById("type");
    const tag = document.getElementById("tag");
    const min = document.getElementById("min");
    const max = document.getElementById("max");
    const sort = document.getElementById("sort");
    if (!root || !query || !type || !tag || !min || !max || !sort) return;

    const cards = Array.from(root.querySelectorAll("[data-listing]"));
    const emptyFilter = document.querySelector("[data-empty-filter]");
    const count = document.querySelector("[data-result-count]");
    const clear = document.getElementById("clear-filters");
    if (!cards.length) return;

    const initial = cards.map((card, index) => ({
      card,
      order: Number(card.getAttribute("data-order") || index),
    }));

    function setSelect(select, value) {
      const match = Array.from(select.options).some((option) => option.value === value);
      if (match) select.value = value;
    }

    function readParams() {
      const params = new URLSearchParams(window.location.search);
      if (params.has("q")) query.value = params.get("q");
      if (params.has("type")) setSelect(type, params.get("type"));
      if (params.has("tag")) setSelect(tag, params.get("tag"));
      if (params.has("min")) min.value = params.get("min");
      if (params.has("max")) max.value = params.get("max");
      if (params.has("sort")) setSelect(sort, params.get("sort"));
    }

    function apply() {
      const needle = query.value.trim().toLowerCase();
      const typeValue = type.value;
      const tagValue = tag.value;
      const minValue = min.value === "" ? null : Number(min.value);
      const maxValue = max.value === "" ? null : Number(max.value);
      const visible = [];
      initial.forEach((item) => {
        const card = item.card;
        const price = Number(card.getAttribute("data-price"));
        const tags = (card.getAttribute("data-tags") || "").split("|").filter(Boolean);
        const haystack = (card.getAttribute("data-search") || "").toLowerCase();
        const matches =
          (!needle || haystack.includes(needle)) &&
          (!typeValue || card.getAttribute("data-type") === typeValue) &&
          (!tagValue || tags.includes(tagValue)) &&
          (minValue === null || Number.isNaN(minValue) || price >= minValue) &&
          (maxValue === null || Number.isNaN(maxValue) || price <= maxValue);
        card.hidden = !matches;
        if (matches) visible.push(item);
      });

      const mode = sort.value;
      visible.sort((a, b) => {
        const priceA = Number(a.card.getAttribute("data-price"));
        const priceB = Number(b.card.getAttribute("data-price"));
        const titleA = a.card.getAttribute("data-title") || "";
        const titleB = b.card.getAttribute("data-title") || "";
        if (mode === "price-asc") return priceA - priceB || a.order - b.order;
        if (mode === "price-desc") return priceB - priceA || a.order - b.order;
        if (mode === "name") return titleA.localeCompare(titleB) || a.order - b.order;
        return a.order - b.order;
      });
      visible.forEach((item) => root.appendChild(item.card));
      initial.forEach((item) => {
        if (item.card.hidden) root.appendChild(item.card);
      });

      if (emptyFilter) emptyFilter.hidden = visible.length !== 0;
      if (count) {
        const shown = visible.length;
        count.textContent = shown === 0 ? "" : shown === 1 ? "1 listing" : `${shown} listings`;
      }

      const params = new URLSearchParams();
      if (query.value.trim()) params.set("q", query.value.trim());
      if (type.value) params.set("type", type.value);
      if (tag.value) params.set("tag", tag.value);
      if (min.value !== "") params.set("min", min.value);
      if (max.value !== "") params.set("max", max.value);
      if (sort.value && sort.value !== "listed") params.set("sort", sort.value);
      const next = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      const current = `${window.location.pathname}${window.location.search}`;
      if (next !== current) window.history.replaceState(null, "", next);
    }

    readParams();
    apply();
    [query, type, tag, min, max, sort].forEach((field) => {
      field.addEventListener("input", apply);
      field.addEventListener("change", apply);
    });
    if (clear) {
      clear.addEventListener("click", () => {
        query.value = "";
        type.value = "";
        tag.value = "";
        min.value = "";
        max.value = "";
        sort.value = "listed";
        apply();
      });
    }
  }

  function line(label, value) {
    return `${label}: ${value || "not provided"}`;
  }

  function initApply() {
    const form = document.getElementById("apply");
    if (!form) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (typeof form.reportValidity === "function" && !form.reportValidity()) return;
      const email = form.getAttribute("data-email") || "";
      const subject = form.getAttribute("data-subject") || "";
      const value = (id) => {
        const field = document.getElementById(id);
        return field ? field.value.trim() : "";
      };
      const body = [
        subject,
        "",
        line("Name", value("name")),
        line("Email", value("email")),
        line("PayPal.me", value("paypal")),
        line("Venmo", value("venmo")),
        line("Chime", value("chime")),
        line("YouTube", value("youtube")),
        line("X", value("x")),
        line("Other link", value("other")),
        "",
        "Links to AI work:",
        value("work") || "not provided",
        "",
        "About the work:",
        value("about") || "not provided",
        "",
        "I confirm I am 18 or older.",
        "I agree to the KaliCanvas rules.",
      ].join("\n");
      const href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      const ready = document.getElementById("apply-ready");
      const text = document.getElementById("apply-text");
      const mail = document.getElementById("apply-mail");
      const copy = document.getElementById("copy-application");
      const full = `To: ${email}\nSubject: ${subject}\n\n${body}`;
      if (text) text.value = full;
      if (mail) mail.setAttribute("href", href);
      if (copy) copy.setAttribute("data-copy", full);
      if (ready) {
        ready.hidden = false;
        ready.scrollIntoView({ block: "nearest" });
      }
      window.setTimeout(() => {
        window.location.href = href;
      }, 250);
    });
  }

  initMenu();
  initCopy();
  initShare();
  initMarket();
  initApply();
})();
