/* Gridbase — shared rendering for every page.
 * Headlines come from assets/data/feeds.json (refreshed by a GitHub Action); topics and
 * podcasts come from data.js. Every story links to its original publisher. */
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toDate = (s) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T12:00:00" : s);
  const fmtDate = (s) => (s ? toDate(s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");
  const byDate = (a, b) => String(b.date).localeCompare(String(a.date));
  const cat = (key) => CATEGORIES[key] || CATEGORIES.general;
  const page = document.body.dataset.page;
  const newTab = ''; // links open in the same tab

  function ago(s) {
    const mins = Math.round((Date.now() - toDate(s)) / 60000);
    if (!isFinite(mins) || mins < 0) return fmtDate(s);
    if (mins < 60) return `${Math.max(mins, 1)} min ago`;
    if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
    if (mins < 60 * 24 * 7) return `${Math.round(mins / 1440)} d ago`;
    return fmtDate(s);
  }

  const ICONS = {
    solar: '<circle cx="32" cy="32" r="11"/><g stroke-linecap="round"><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M15 49l6-6M43 21l6-6"/></g>',
    wind: '<path d="M32 30v28M26 58h12"/><path d="M32 30 30 8c4 0 7 2 7 6l-5 16zM32 30l20 10c-2 3-6 4-9 2L32 30zM32 30 12 40c-1-4 1-7 4-8l16-2z"/>',
    storage: '<rect x="14" y="18" width="34" height="30" rx="4"/><path d="M48 28h4v10h-4M30 24l-6 12h8l-4 10"/>',
    nuclear: '<circle cx="32" cy="32" r="4"/><ellipse cx="32" cy="32" rx="22" ry="8"/><ellipse cx="32" cy="32" rx="22" ry="8" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="22" ry="8" transform="rotate(-60 32 32)"/>',
    oilgas: '<path d="M32 10C26 22 20 29 20 38a12 12 0 0 0 24 0c0-9-6-16-12-28z"/>',
    ev: '<path d="M12 40l4-12c1-3 3-4 6-4h20c3 0 5 1 6 4l4 12v8H12z"/><circle cx="22" cy="48" r="4"/><circle cx="42" cy="48" r="4"/><path d="M33 28l-4 7h6l-4 7"/>',
    policy: '<path d="M32 10v44M20 54h24M14 20h36M14 20l-6 14a7 7 0 0 0 12 0zM50 20l-6 14a7 7 0 0 0 12 0z"/>',
    general: '<path d="M36 6 16 36h14l-4 22 22-32H34z"/>',
    markets: '<path d="M8 52h48M12 44l12-14 10 8 18-22"/><path d="M44 16h8v8"/>',
    datacenters: '<rect x="14" y="10" width="36" height="12" rx="2"/><rect x="14" y="26" width="36" height="12" rx="2"/><rect x="14" y="42" width="36" height="12" rx="2"/><path d="M20 16h2M20 32h2M20 48h2"/>',
    transmission: '<path d="M32 6 22 58M32 6l10 52M24 46h16M26 32h12M18 18h28M32 6v12"/>',
    minerals: '<path d="M20 12h24l10 14-22 28L10 26z"/><path d="M10 26h44M24 12l-4 14 12 28 12-28-4-14"/>',
    geopolitics: '<circle cx="32" cy="32" r="22"/><path d="M10 32h44M32 10c7 7 7 37 0 44M32 10c-7 7-7 37 0 44"/>',
    development: '<path d="M32 56V30M32 30c0-10 8-16 18-16 0 10-8 16-18 16zM32 38c0-8-6-13-14-13 0 8 6 13 14 13z"/>',
  };

  const ICON_FOR = { renewables: "solar", fossil: "oilgas" };
  function cover(key, extraClass = "") {
    return `<div class="cover ${extraClass}" style="--c:${cat(key).color}" aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round">${ICONS[ICON_FOR[key] || key] || ICONS.general}</svg>
    </div>`;
  }

  const WORLD_CATS = ["geopolitics", "development"];
  const isWorld = (it) => it.kind === "world";
  const kindLabel = (k) => ({ analysis: "Analysis", world: "World" }[k] || "News");
  const tag = (key) =>
    `<a class="tag" href="${WORLD_CATS.includes(key) ? "world" : "news"}.html?cat=${encodeURIComponent(key)}" style="--c:${cat(key).color}">${esc(cat(key).label)}</a>`;

  const normCat = (k) => CATEGORY_ALIASES[k] || k;
  const mtags = (it) => (it.tags || []).map((t) =>
    `<a class="mtag" href="${isWorld(it) ? "world" : "news"}.html?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join("");

  // Save / bookmark (stored only in this browser).
  const storyEntry = (it) => ({ type: "story", key: it.url, title: it.title, url: it.url, source: it.source,
    date: it.date, category: it.category, kind: it.kind });
  const saveBtn = (entry) =>
    `<button class="save-btn" type="button" data-save="${esc(JSON.stringify(entry))}" aria-pressed="false" title="Save to your Library">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>Save</span></button>`;

  const byline = (it) =>
    `<div class="byline"><strong class="source">${esc(it.source)}</strong>${it.author ? ` · ${esc(it.author)}` : ""}${it.date ? ` · <time datetime="${esc(it.date)}" title="${esc(fmtDate(it.date))}">${ago(it.date)}</time>` : ""}</div>`;

  function card(it, variant = "") {
    return `<article class="card ${variant}" data-story="${esc(it.url)}">
      <a href="${esc(it.url)}" ${newTab} class="card-media" tabindex="-1" aria-hidden="true">${cover(it.category)}</a>
      <div class="card-body">
        <div class="meta">${tag(it.category)}${mtags(it)}<span>${kindLabel(it.kind)}</span>${saveBtn(storyEntry(it))}</div>
        <h3><a href="${esc(it.url)}" ${newTab}>${esc(it.title)}<span class="ext" aria-label="(on ${esc(it.source)})"> ↗</span></a></h3>
        ${it.summary ? `<p>${esc(it.summary)}</p>` : ""}
        ${byline(it)}
      </div>
    </article>`;
  }

  function newsRow(it) {
    return `<li class="news-row" data-story="${esc(it.url)}">
      <time datetime="${esc(it.date)}">${ago(it.date)}</time>
      <div>
        <a href="${esc(it.url)}" ${newTab}>${esc(it.title)}</a>
        <div class="row-meta">${tag(it.category)}${mtags(it)}<span>${esc(it.source)}</span>${saveBtn(storyEntry(it))}</div>
      </div>
    </li>`;
  }

  /* ---------- podcasts (Spotify) ---------- */
  const spotifyShow = (id) => `https://open.spotify.com/show/${encodeURIComponent(id)}`;
  const showPage = (s) => `show.html?id=${encodeURIComponent(s.spotifyId)}`;
  const initials = (name) =>
    name.split(/[\s:]+/).filter((w) => w && !/^(the|with|and|of|a)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  // Play loads Spotify's player for the whole show, which always starts on its newest episode.
  const playBtn = (s, label = "Play latest episode") =>
    `<button class="btn btn-sm load-embed" data-show="${esc(s.spotifyId)}" data-title="${esc(s.name)}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>${label}</button>`;

  // Cover image over an initials tile; if the image fails to load, the initials show instead.
  const artwork = (s) => {
    const src = s.artwork || s.latest?.image;
    return `<div class="show-mono" aria-hidden="true">${esc(initials(s.name))}${src
      ? `<img src="${esc(src)}" alt="" loading="lazy" width="64" height="64" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`;
  };

  const epSummary = (s) => s.latest?.summary && s.latest.summaryFor === s.latest.title
    ? `<p class="ep-summary"><span class="ai-tag" title="Summarized by AI from the episode's show notes">AI summary</span>${esc(s.latest.summary)}</p>` : "";

  function showCard(s) {
    return `<article class="show-card" data-embed-host style="--c:${cat(s.category).color}">
      <div class="show-top">
        ${artwork(s)}
        <div>
          <h3><a href="${showPage(s)}">${esc(s.name)}</a></h3>
          <div class="byline">${esc(s.publisher)}</div>
        </div>
      </div>
      <p>${esc(s.description)}</p>
      <div class="show-latest">
        <small>Latest episode · ${fmtDate(s.latest.date)}</small>
        <span>${esc(s.latest.title)}</span>
        ${epSummary(s)}
      </div>
      <div class="embed-slot"></div>
      <div class="show-actions">
        ${playBtn(s)}
        <a class="btn-ghost btn-sm" href="${showPage(s)}">All episodes →</a>
      </div>
    </article>`;
  }

  const mins = (m) => (m ? `${m} min` : "");
  const spotifySearch = (s, ep) => `https://open.spotify.com/search/${encodeURIComponent(`${s.name} ${ep.title}`)}/episodes`;
  const episodeEntry = (s, ep) => ({ type: "episode", key: `${s.spotifyId}|${ep.title}`, title: ep.title,
    url: ep.url || spotifySearch(s, ep), source: s.name, date: ep.date, category: ep.category || s.category,
    spotifyId: s.spotifyId, minutes: ep.minutes || 0 });

  function episodeRow(s) {
    return `<li class="episode" data-embed-host style="--c:${cat(s.category).color}">
      ${artwork(s)}
      <div class="episode-info">
        <div class="meta"><a class="show-link" href="${showPage(s)}">${esc(s.name)}</a><span>${fmtDate(s.latest.date)}</span>${s.latest.minutes ? `<span>${mins(s.latest.minutes)}</span>` : ""}${saveBtn(episodeEntry(s, s.latest))}</div>
        <h3>${esc(s.latest.title)}</h3>
        ${epSummary(s)}
        <div class="embed-slot"></div>
        <div class="show-actions">${playBtn(s, "Play")}<a class="btn-ghost btn-sm" href="${spotifyShow(s.spotifyId)}" ${newTab}>Show on Spotify ↗</a></div>
      </div>
    </li>`;
  }

  // Highlight query words in plain text (escaped piece by piece, so markup can't sneak in).
  const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function hl(text, words) {
    if (!words || !words.length || !text) return esc(text);
    const re = new RegExp(`(${words.map(reEsc).join("|")})`, "gi");
    return String(text).split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join("");
  }
  // For a long description, show the passage around the first match instead of the opening.
  function snippet(ep, words) {
    const text = ep.text || ep.blurb || "";
    if (!words || !words.length || text.length <= 280) return ep.blurb || text;
    const low = text.toLowerCase();
    const at = Math.min(...words.map((w) => { const i = low.indexOf(w); return i < 0 ? Infinity : i; }));
    if (!isFinite(at) || at < 200) return ep.blurb || text.slice(0, 280) + "…";
    const from = text.lastIndexOf(" ", at - 90) + 1;
    return "…" + text.slice(from, from + 280).replace(/\s+\S*$/, "") + "…";
  }

  // One episode of a show, for browsing, show pages and search results.
  function episodeItem(s, ep, words = [], showName = true) {
    return `<li class="ep-item" style="--c:${cat(s.category).color}">
      ${showName ? `<a href="${showPage(s)}" class="ep-art-link" aria-label="${esc(s.name)}: all episodes">${artwork(s)}</a>` : ""}
      <div>
        <div class="meta">${showName ? `<a class="show-link" href="${showPage(s)}">${esc(s.name)}</a>` : ""}<span>${fmtDate(ep.date)}</span>${ep.minutes ? `<span>${mins(ep.minutes)}</span>` : ""}</div>
        <h3>${hl(ep.title, words)}</h3>
        ${snippet(ep, words) ? `<p class="ep-blurb">${hl(snippet(ep, words), words)}</p>` : ""}
        <div class="row-meta">${(ep.topics || []).filter((k) => k !== "general").slice(0, 3).map(tag).join("")}${mtags(ep)}</div>
        <div class="show-actions">
          ${ep.audio ? `<button class="btn btn-sm play-audio" data-audio="${esc(ep.audio)}" data-title="${esc(ep.title)}" data-show-name="${esc(s.name)}" data-art="${esc(s.artwork || s.latest?.image || "")}" data-href="${esc(showPage(s))}" data-minutes="${ep.minutes || 0}"><svg viewBox="0 0 24 24" aria-hidden="true" class="i-play"><path d="M8 5v14l11-7z"/></svg><svg viewBox="0 0 24 24" aria-hidden="true" class="i-pause"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg><span>Play</span></button>` : ""}
          ${ep.url ? `<a class="${ep.audio ? "btn-ghost" : "btn"} btn-sm" href="${esc(ep.url)}">Episode page ↗</a>` : ""}
          <a class="btn-ghost btn-sm" href="${esc(spotifySearch(s, ep))}">Find on Spotify ↗</a>
          ${saveBtn(episodeEntry(s, ep))}
        </div>
      </div>
    </li>`;
  }
  const allEpisodes = () => SHOWS.flatMap((s) => (s.episodes && s.episodes.length ? s.episodes : [s.latest]).map((ep) => ({ s, ep })))
    .sort((a, b) => String(b.ep.date).localeCompare(String(a.ep.date)));

  // The full episode archive: every episode of every show we list (see fetch_podcasts.py).
  // Episodes are stored one file per show (assets/data/episodes/<id>.json); a show page loads just its own.
  const ARCHIVE_CACHE = new Map();
  const trimBlurb = (t) => (t.length <= 280 ? t : t.slice(0, 280).replace(/\s+\S*$/, "").replace(/[,.;:]$/, "") + "…");
  async function loadShowEpisodes(s) {
    if (ARCHIVE_CACHE.has(s.spotifyId)) return ARCHIVE_CACHE.get(s.spotifyId);
    const job = (async () => {
      let recs = [];
      try {
        const res = await fetch(`assets/data/episodes/${encodeURIComponent(s.spotifyId)}.json`, { cache: "no-cache" });
        if (res.ok) recs = (await res.json()).episodes || [];
      } catch (e) {}
      const list = recs.length
        ? recs.map((r) => {
            const text = r.x || "";
            return { s, ep: { title: r.t, date: r.d, minutes: r.m || 0, url: r.u || "", audio: r.a || "", text,
              blurb: trimBlurb(text), topics: r.k || [], tags: r.g || [], category: (r.k || [])[0] || s.category } };
          })
        : (s.episodes && s.episodes.length ? s.episodes : [s.latest]).map((ep) =>
            ({ s, ep: { ...ep, text: ep.blurb || "", topics: ep.topics || [], tags: ep.tags || [] } }));
      list.forEach((e) => {
        e.titleLow = e.ep.title.toLowerCase();
        e.hay = [e.ep.title, e.ep.text, s.name, s.publisher, ...e.ep.topics.map((t) => cat(t).label), ...e.ep.tags].join(" ").toLowerCase();
      });
      return list;
    })();
    ARCHIVE_CACHE.set(s.spotifyId, job);
    return job;
  }
  // Every episode of every show (for the episode browser and site search), newest first.
  let ARCHIVE = null;
  async function loadArchive() {
    if (!ARCHIVE) ARCHIVE = Promise.all(SHOWS.map(loadShowEpisodes))
      .then((lists) => lists.flat().sort((a, b) => String(b.ep.date).localeCompare(String(a.ep.date))));
    return ARCHIVE;
  }
  const queryWords = (q) => q.toLowerCase().replace(/["“”]/g, " ").split(/\s+/).filter(Boolean);
  // Every word must appear; titles count more than descriptions, and the whole phrase in a title most.
  function rankEpisodes(list, q) {
    const words = queryWords(q);
    if (!words.length) return list;
    const phrase = words.join(" ");
    return list.filter((e) => words.every((w) => e.hay.includes(w)))
      .map((e) => {
        let score = words.reduce((n, w) => n + (e.titleLow.includes(w) ? 3 : 1), 0);
        if (words.length > 1 && e.titleLow.includes(phrase)) score += 5;
        else if (words.length > 1 && e.hay.includes(phrase)) score += 2;
        return { e, score };
      })
      .sort((a, b) => b.score - a.score || String(b.e.ep.date).localeCompare(String(a.e.ep.date)))
      .map((x) => x.e);
  }

  /* ---------- mini player (one shared audio element, docked above the tab bar) ---------- */
  const PLAYER_KEY = "gridbase-player";
  const clock = (t) => {
    t = Math.max(0, Math.floor(t || 0));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = String(t % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  };
  const ICON_PLAY = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;
  const ICON_PAUSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>`;
  function wireAudio() {
    const audio = new Audio();
    audio.preload = "metadata";
    const el = document.createElement("div");
    el.className = "miniplayer";
    el.hidden = true;
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Now playing");
    el.innerHTML = `
      <div class="mp-progress" aria-hidden="true"><span></span></div>
      <div class="mp-row">
        <a class="mp-art"><img alt="" referrerpolicy="no-referrer" onerror="this.hidden=true"></a>
        <button class="mp-text" aria-expanded="false" aria-label="Show player controls"><strong></strong><small></small></button>
        <button class="mp-btn mp-back" aria-label="Back 15 seconds"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/><text x="12" y="16.5" text-anchor="middle" font-size="7" font-weight="700">15</text></svg></button>
        <button class="mp-btn mp-toggle" aria-label="Play">${ICON_PLAY}</button>
        <button class="mp-btn mp-fwd" aria-label="Forward 30 seconds"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2l5 4-5 4V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z"/><text x="12" y="16.5" text-anchor="middle" font-size="7" font-weight="700">30</text></svg></button>
        <button class="mp-btn mp-close" aria-label="Close player"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="mp-more">
        <span class="mp-cur">0:00</span>
        <input class="mp-seek" type="range" min="0" max="1000" value="0" aria-label="Seek">
        <span class="mp-left">-0:00</span>
        <button class="mp-rate" aria-label="Playback speed">1×</button>
      </div>`;
    document.body.append(el);
    const q = (c) => el.querySelector(c);
    let cur = null, lastSave = 0, seeking = false;
    const RATES = [1, 1.25, 1.5, 2, 0.8];

    const save = () => {
      if (!cur) return;
      try { localStorage.setItem(PLAYER_KEY, JSON.stringify({ ...cur, t: audio.currentTime || cur.t || 0, rate: audio.playbackRate })); } catch (e) {}
    };
    const syncButtons = () => {
      const playing = !audio.paused;
      if (q(".mp-toggle").getAttribute("aria-label") !== (playing ? "Pause" : "Play")) {
        q(".mp-toggle").innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
        q(".mp-toggle").setAttribute("aria-label", playing ? "Pause" : "Play");
      }
      document.querySelectorAll(".play-audio").forEach((b) => {
        const on = cur && b.dataset.audio === cur.src;
        b.classList.toggle("is-current", !!on);
        b.classList.toggle("is-playing", !!on && playing);
        const label = on ? (playing ? "Pause" : "Resume") : "Play", span = b.querySelector("span");
        if (span.textContent !== label) span.textContent = label; // unchanged text: no DOM change, no observer loop
      });
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    };
    const progress = () => {
      const d = audio.duration || (cur?.minutes || 0) * 60, t = audio.currentTime || cur?.t || 0;
      q(".mp-progress span").style.width = d ? `${Math.min(100, (t / d) * 100)}%` : "0";
      q(".mp-cur").textContent = clock(t);
      q(".mp-left").textContent = d ? "-" + clock(d - t) : "";
      if (!seeking && d) q(".mp-seek").value = String(Math.round((t / d) * 1000));
    };
    function load(info, startAt = 0, autoplay = true) {
      cur = { src: info.src, title: info.title, show: info.show, art: info.art, href: info.href, minutes: +info.minutes || 0, t: startAt };
      audio.src = info.src;
      audio.playbackRate = info.rate || 1;
      q(".mp-rate").textContent = `${audio.playbackRate}×`;
      q(".mp-text strong").textContent = info.title;
      q(".mp-text small").textContent = info.show;
      q(".mp-art").href = info.href || "podcasts.html";
      const img = q(".mp-art img");
      if (info.art) { img.src = info.art; img.hidden = false; } else img.hidden = true;
      el.hidden = false;
      document.body.classList.add("has-player");
      if (startAt) audio.addEventListener("loadedmetadata", () => { audio.currentTime = startAt; progress(); }, { once: true });
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: info.title, artist: info.show, album: "Gridbase",
          artwork: info.art ? [{ src: info.art, sizes: "300x300" }] : [] });
      }
      if (autoplay) audio.play().catch(() => {});
      progress(); syncButtons(); save();
    }
    const close = () => {
      audio.pause(); audio.removeAttribute("src"); audio.load();
      cur = null; el.hidden = true; el.classList.remove("open");
      document.body.classList.remove("has-player");
      try { localStorage.removeItem(PLAYER_KEY); } catch (e) {}
      syncButtons();
    };
    const skip = (n) => { audio.currentTime = Math.max(0, Math.min((audio.duration || Infinity) - 1, audio.currentTime + n)); progress(); };

    document.addEventListener("click", (e) => {
      const b = e.target.closest(".play-audio");
      if (!b) return;
      if (cur && cur.src === b.dataset.audio) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
      load({ src: b.dataset.audio, title: b.dataset.title, show: b.dataset.showName, art: b.dataset.art, href: b.dataset.href, minutes: b.dataset.minutes });
    });
    q(".mp-toggle").addEventListener("click", () => (audio.paused ? audio.play().catch(() => {}) : audio.pause()));
    q(".mp-back").addEventListener("click", () => skip(-15));
    q(".mp-fwd").addEventListener("click", () => skip(30));
    q(".mp-close").addEventListener("click", close);
    q(".mp-text").addEventListener("click", () => {
      const open = el.classList.toggle("open");
      q(".mp-text").setAttribute("aria-expanded", String(open));
    });
    q(".mp-rate").addEventListener("click", () => {
      audio.playbackRate = RATES[(RATES.indexOf(audio.playbackRate) + 1) % RATES.length];
      q(".mp-rate").textContent = `${audio.playbackRate}×`;
      save();
    });
    const seek = q(".mp-seek");
    seek.addEventListener("input", () => { seeking = true; const d = audio.duration; if (d) q(".mp-cur").textContent = clock((seek.value / 1000) * d); });
    seek.addEventListener("change", () => { seeking = false; if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; progress(); });
    ["play", "pause"].forEach((ev) => audio.addEventListener(ev, () => { syncButtons(); save(); }));
    audio.addEventListener("timeupdate", () => {
      progress();
      if (Date.now() - lastSave > 5000) { lastSave = Date.now(); save(); }
    });
    audio.addEventListener("ended", () => { audio.currentTime = 0; syncButtons(); save(); });
    window.addEventListener("pagehide", save);
    if ("mediaSession" in navigator) {
      const ms = navigator.mediaSession;
      const h = (a, fn) => { try { ms.setActionHandler(a, fn); } catch (e) {} };
      h("play", () => audio.play()); h("pause", () => audio.pause());
      h("seekbackward", () => skip(-15)); h("seekforward", () => skip(30));
      h("seekto", (d) => { audio.currentTime = d.seekTime; progress(); });
    }
    // New buttons appear as lists render; keep their Play / Pause labels right.
    new MutationObserver(() => { if (cur) syncButtons(); }).observe(document.body, { childList: true, subtree: true });
    // Carry on where you left off: the last episode comes back paused at the same spot on every page.
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_KEY) || "null");
      if (saved && saved.src) load(saved, saved.t || 0, false);
    } catch (e) {}
  }

  let SHOWS = [];
  async function loadPodcasts() {
    try {
      const res = await fetch("assets/data/podcasts.json", { cache: "no-cache" });
      if (res.ok) SHOWS = ((await res.json()).shows || []).filter((s) => s.spotifyId && s.latest?.title);
    } catch (e) {}
  }
  const isWorldShow = (s) => WORLD_CATS.includes(s.category);
  const latestEpisodes = (filter = () => true) => SHOWS.filter(filter).sort((a, b) => String(b.latest.date).localeCompare(String(a.latest.date)));

  function wireEmbeds() {
    document.addEventListener("click", (e) => {
      const b = e.target.closest(".load-embed");
      if (!b) return;
      const slot = b.closest("[data-embed-host]").querySelector(".embed-slot");
      slot.innerHTML = `<iframe title="Spotify player: ${esc(b.dataset.title)}" src="https://open.spotify.com/embed/show/${encodeURIComponent(b.dataset.show)}?utm_source=generator"
        height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
      b.remove();
    });
  }

  /* ---------- feed data ---------- */
  async function loadFeed() {
    try {
      const res = await fetch("assets/data/feeds.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      const feed = await res.json();
      feed.items = (feed.items || []).filter((i) => i.title && i.url).sort(byDate);
      feed.items.forEach((i) => {
        i.category = normCat(i.category);
        i.topics = (i.topics && i.topics.length ? i.topics : [i.category]).map(normCat);
        i.tags = i.tags || [];
      });
      return feed;
    } catch (e) {
      return { items: [], sources: [], error: true };
    }
  }

  const updatedText = (feed) =>
    feed.fetchedAt ? `Updated ${new Date(feed.fetchedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "";

  const emptyMsg = (feed) =>
    `<p class="empty">${feed.error ? "Headlines couldn't be loaded right now. Please try again in a moment." : "No stories yet. Headlines refresh every few hours."}</p>`;

  /* ---------- layout: header & footer ---------- */
  function renderChrome() {
    const nav = [
      ["index.html", "Home", "home"],
      ["briefing.html", "Briefing", "briefing"],
      ["news.html", "News", "news"],
      ["world.html", "World", "world"],
      ["podcasts.html", "Podcasts", "podcasts"],
      ["library.html", "Library", "library"],
    ];
    const header = document.createElement("header");
    header.className = "site-header";
    header.innerHTML = `<div class="wrap header-inner">
      <a class="logo" href="index.html"><span class="logo-mark" aria-hidden="true">⚡</span>${esc(SITE.name)}</a>
      <button class="menu-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">
        <span></span><span></span><span></span>
      </button>
      <nav id="site-nav" class="site-nav">
        ${nav.map(([href, label, key]) => `<a href="${href}"${key === page ? ' aria-current="page"' : ""}>${label}${key === "library" ? '<span class="lib-count" hidden></span>' : ""}</a>`).join("")}
        <a class="mobile-only" href="about.html"${page === "about" ? ' aria-current="page"' : ""}>About &amp; sources</a>
        <a class="icon-link" href="search.html" aria-label="Search" title="Search"${page === "search" ? ' aria-current="page"' : ""}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="icon-link-label">Search</span></a>
        <button class="theme-toggle" aria-label="Toggle dark mode" title="Toggle dark mode">
          <svg viewBox="0 0 24 24" class="i-moon"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/></svg>
          <svg viewBox="0 0 24 24" class="i-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg>
        </button>
      </nav>
    </div>`;
    document.body.prepend(header);

    // Phone layout: an iOS-style tab bar along the bottom of the screen.
    const TABS = [
      ["index.html", "Today", ["home", "briefing", "about"], '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>'],
      ["news.html", "News", ["news", "world"], '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 12.5h8M8 16h5"/>'],
      ["podcasts.html", "Podcasts", ["podcasts", "show"], '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'],
      ["search.html", "Search", ["search"], '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'],
      ["library.html", "Library", ["library"], '<path d="M6 3.5h12v17l-6-4-6 4z"/>'],
    ];
    const tabnav = document.createElement("nav");
    tabnav.className = "tabnav";
    tabnav.setAttribute("aria-label", "App sections");
    tabnav.innerHTML = TABS.map(([href, label, keys, icon]) =>
      `<a href="${href}"${keys.includes(page) ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span>${href === "library.html" ? '<i class="lib-count" hidden></i>' : ""}</a>`).join("");
    document.body.append(tabnav);

    // Large title on the home screen, as in iOS apps.
    if (page === "home") {
      const t = document.createElement("div");
      t.className = "wrap large-title";
      t.innerHTML = `<small>${esc(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}</small><h1>Today</h1>`;
      $("main").prepend(t);
    }

    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `<div class="wrap footer-inner">
      <div>
        <a class="logo" href="index.html"><span class="logo-mark" aria-hidden="true">⚡</span>${esc(SITE.name)}</a>
        <p>${esc(SITE.description)}</p>
      </div>
      <div>
        <h4>Topics</h4>
        ${Object.entries(CATEGORIES).filter(([k]) => k !== "general").map(([k, c]) => `<a href="${WORLD_CATS.includes(k) ? "world" : "news"}.html?cat=${k}">${esc(c.label)}</a>`).join("")}
      </div>
      <div>
        <h4>Explore</h4>
        <a href="news.html?type=news">Latest news</a>
        <a href="news.html?type=analysis">Analysis</a>
        <a href="world.html">World</a>
        <a href="podcasts.html">Podcasts</a>
        <a href="library.html">Your library</a>
        <a href="search.html">Search</a>
        <a href="about.html">About &amp; sources</a>
      </div>
    </div>
    <div class="wrap footer-bottom">Headlines and summaries belong to their publishers and link to the original stories.</div>`;
    document.body.append(footer);

    const toggle = $(".menu-toggle");
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      $("#site-nav").classList.toggle("open", !open);
    });

    $(".theme-toggle").addEventListener("click", () => {
      const current = document.documentElement.dataset.theme ||
        (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---------- search ---------- */
  const storyText = (i) => [i.title, i.summary, i.author, i.source, ...(i.topics || []).map((t) => cat(t).label), ...(i.tags || [])].join(" ").toLowerCase();
  // Every word of the query must appear somewhere (e.g. "ercot battery").
  const matches = (text, q) => q.split(/\s+/).filter(Boolean).every((w) => text.includes(w));

  /* ---------- pages ---------- */
  function renderTeaser(feed) {
    const t = $("#brief-teaser");
    if (!t || !feed.items.length) return;
    const b = buildBriefing(feed);
    if (!b.picks.length) return;
    const read = readSet(), done = b.picks.filter((c) => read.has(c.lead.url)).length;
    t.innerHTML = `<span class="bt-icon" aria-hidden="true">☀</span>
      <span class="bt-text"><strong>Today in energy</strong>
        <span>${b.picks.length} developments · about ${Math.max(6, b.picks.length * 2)} min · ${done === b.picks.length ? "all caught up ✓" : done ? `${done} of ${b.picks.length} read` : `starting with “${esc(b.picks[0].lead.title)}”`}</span></span>
      <span class="bt-go">${done && done < b.picks.length ? "Continue" : done ? "Review" : "Start"} →</span>`;
    t.hidden = false;
  }

  function renderHome(feed) {
    renderTeaser(feed);
    const world = feed.items.filter(isWorld);
    const items = feed.items.filter((i) => !isWorld(i));
    const analysis = items.filter((i) => i.kind === "analysis");
    const news = items.filter((i) => i.kind !== "analysis");
    const lead = analysis[0] || items[0];
    const side = lead ? (analysis.length > 3 ? analysis : items).filter((i) => i !== lead).slice(0, 3) : [];
    const shown = new Set([lead, ...side]);

    $("#hero").innerHTML = !lead ? emptyMsg(feed) : `
      <article class="lead" data-story="${esc(lead.url)}">
        <a href="${esc(lead.url)}" ${newTab} class="lead-media" tabindex="-1" aria-hidden="true">${cover(lead.category, "cover-lg")}</a>
        <div class="lead-body">
          <div class="meta">${tag(lead.category)}${mtags(lead)}<span>${lead.kind === "analysis" ? "Analysis" : "Top story"}</span>${saveBtn(storyEntry(lead))}</div>
          <h1><a href="${esc(lead.url)}" ${newTab}>${esc(lead.title)}</a></h1>
          ${lead.summary ? `<p>${esc(lead.summary)}</p>` : ""}
          ${byline(lead)}
        </div>
      </article>
      <div class="hero-side">${side.map((i) => card(i, "card-compact")).join("")}</div>`;

    $("#latest-news").innerHTML = news.filter((i) => !shown.has(i)).slice(0, 8).map(newsRow).join("") || emptyMsg(feed);
    $("#latest-analysis").innerHTML = analysis.filter((i) => !shown.has(i)).slice(0, 3).map((i) => card(i, "card-row card-row-sm")).join("")
      || `<p class="empty">More analysis soon.</p>`;
    $("#world-geo").innerHTML = world.filter((i) => i.category === "geopolitics").slice(0, 6).map(newsRow).join("") || `<p class="empty">Coming soon.</p>`;
    $("#world-dev").innerHTML = world.filter((i) => i.category === "development").slice(0, 6).map(newsRow).join("") || `<p class="empty">Coming soon.</p>`;
    $("#latest-episodes").innerHTML = latestEpisodes((s) => !isWorldShow(s)).slice(0, 3).map(episodeRow).join("");
    $("#updated").textContent = updatedText(feed);

    $("#topics").innerHTML = Object.entries(CATEGORIES)
      .filter(([k]) => k !== "general" && !WORLD_CATS.includes(k))
      .map(([k, c]) => {
        const n = items.filter((i) => i.topics.includes(k)).length;
        return `<a class="topic" href="news.html?cat=${k}" style="--c:${c.color}">${cover(k, "cover-sm")}<span>${esc(c.label)}</span><small>${n} ${n === 1 ? "story" : "stories"}</small></a>`;
      })
      .join("");
    const ops = $("#operators");
    if (ops) ops.innerHTML = TAGS.map((t) => {
      const n = items.filter((i) => i.tags.includes(t)).length;
      return `<a class="op-chip" href="news.html?tag=${encodeURIComponent(t)}"><strong>${esc(t)}</strong><small>${n}</small></a>`;
    }).join("");
  }

  function renderListing(feed, fixedKind) {
    const params = new URLSearchParams(location.search);
    let active = normCat(params.get("cat") || "all");
    let tagSel = params.get("tag") || "all";
    let when = params.get("when") || "any";
    let query = params.get("q") || "";
    let kind = fixedKind || params.get("type") || "all";
    let source = params.get("source") || "all";
    const pool = feed.items.filter((i) => (fixedKind ? i.kind === fixedKind : !isWorld(i)));
    const list = $("#listing");
    const search = $("#search");
    const filters = $("#filters");
    const types = $("#types");
    const sources = $("#sources");

    filters.innerHTML = [["all", "All topics"], ...Object.entries(CATEGORIES).map(([k, c]) => [k, c.label])]
      .filter(([k]) => k === "all" || k === active || pool.some((i) => i.topics.includes(k)))
      .map(([k, label]) => `<button class="chip" data-cat="${k}" style="--c:${k === "all" ? "var(--accent)" : cat(k).color}">${esc(label)}</button>`)
      .join("");
    if (types) {
      types.innerHTML = [["all", "All"], ["news", "News"], ["analysis", "Analysis"]]
        .map(([k, label]) => `<button data-type="${k}">${label}</button>`).join("");
      types.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (b) { kind = b.dataset.type; draw(); }
      });
    }
    // Market/region tags and date range, added next to the existing filters.
    const tagNames = TAGS.filter((t) => t === tagSel || pool.some((i) => i.tags.includes(t)));
    let tagRow = $("#tagfilters");
    if (!tagRow && tagNames.length) {
      filters.insertAdjacentHTML("afterend", '<div class="chips chips-tags" id="tagfilters" role="group" aria-label="Markets and regions"></div>');
      tagRow = $("#tagfilters");
    }
    if (tagRow) tagRow.innerHTML = `<span class="chips-label">Markets &amp; regions</span>` + tagNames.map((t) =>
      `<button class="chip chip-tag" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
    sources.insertAdjacentHTML("afterend", `<select id="when" class="select" aria-label="Date">
      <option value="any">Any time</option><option value="day">Last 24 hours</option><option value="week">This week</option><option value="month">This month</option></select>`);
    const whenSel = $("#when");
    whenSel.value = ["any", "day", "week", "month"].includes(when) ? when : "any";
    whenSel.addEventListener("change", () => { when = whenSel.value; draw(); });
    tagRow?.addEventListener("click", (e) => {
      const b = e.target.closest(".chip-tag");
      if (b) { tagSel = tagSel === b.dataset.tag ? "all" : b.dataset.tag; draw(); }
    });
    const since = () => ({ day: 1, week: 7, month: 31 }[when] || 0);

    const names = [...new Set(pool.map((i) => i.source))].sort();
    sources.innerHTML = `<option value="all">All sources</option>` + names.map((n) => `<option>${esc(n)}</option>`).join("");
    if (!names.includes(source)) source = "all";
    sources.value = source;
    sources.addEventListener("change", () => { source = sources.value; draw(); });
    search.value = query;
    $("#updated").textContent = updatedText(feed);

    function draw() {
      filters.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === active)));
      types?.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.type === kind)));
      tagRow?.querySelectorAll(".chip-tag").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tag === tagSel)));
      const q = query.trim().toLowerCase();
      const cutoff = since() ? Date.now() - since() * 86400000 : 0;
      const items = pool
        .filter((i) => kind === "all" || i.kind === kind)
        .filter((i) => active === "all" || i.topics.includes(active))
        .filter((i) => tagSel === "all" || i.tags.includes(tagSel))
        .filter((i) => !cutoff || toDate(i.date) >= cutoff)
        .filter((i) => source === "all" || i.source === source)
        .filter((i) => !q || matches(storyText(i), q));
      list.innerHTML = items.length
        ? items.map((i) => card(i, "card-row")).join("")
        : pool.length ? `<p class="empty">No stories match${q ? ` “${esc(query)}”` : ""}. Try another search, topic or source.</p>` : emptyMsg(feed);
      $("#result-count").textContent = `${items.length} ${items.length === 1 ? "story" : "stories"}`;
      const url = new URL(location.href);
      const set = (k, v, def) => (v === def || !v ? url.searchParams.delete(k) : url.searchParams.set(k, v));
      set("cat", active, "all"); set("q", q && query, ""); set("source", source, "all"); set("tag", tagSel, "all"); set("when", when, "any");
      if (!fixedKind) set("type", kind, "all");
      history.replaceState(null, "", url);
    }

    filters.addEventListener("click", (e) => {
      const b = e.target.closest(".chip");
      if (b) { active = b.dataset.cat; draw(); }
    });
    search.addEventListener("input", () => { query = search.value; draw(); });
    draw();
  }

  // A paged list: draws the first chunk, then "Show more" adds the next.
  function pagedList(out, items, render, step = 30) {
    let shown = 0;
    const more = () => {
      out.querySelector(".more-wrap")?.remove();
      out.insertAdjacentHTML("beforeend", items.slice(shown, shown + step).map(render).join(""));
      shown += step;
      if (shown < items.length) {
        out.insertAdjacentHTML("beforeend", `<li class="more-wrap"><button class="btn-ghost more-btn">Show more (${(items.length - shown).toLocaleString()} left)</button></li>`);
        out.querySelector(".more-btn").addEventListener("click", more);
      }
    };
    out.innerHTML = "";
    more();
  }
  const years = (list) => [...new Set(list.map((e) => String(e.ep.date).slice(0, 4)))].filter(Boolean).sort().reverse();
  const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  // Episode database: search every episode, filter by show, topic and year, sort; state lives in the URL.
  async function renderEpisodeBrowser() {
    const box = $("#episode-browser");
    if (!box) return;
    const input = $("#ep-search"), topicSel = $("#ep-topic"), showSel = $("#ep-show"), yearSel = $("#ep-year"),
      sortSel = $("#ep-sort"), out = $("#ep-results"), count = $("#ep-count");
    out.innerHTML = `<p class="empty">Loading the episode archive…</p>`;
    const eps = await loadArchive();
    const topicKeys = Object.keys(CATEGORIES).filter((k) => k !== "general" && eps.some(({ ep }) => ep.topics.includes(k)));
    topicSel.innerHTML = `<option value="all">All topics</option>` + topicKeys.map((k) => `<option value="${k}">${esc(cat(k).label)}</option>`).join("");
    const perShow = eps.reduce((m, e) => m.set(e.s.spotifyId, (m.get(e.s.spotifyId) || 0) + 1), new Map());
    showSel.innerHTML = `<option value="all">All shows</option>` + [...SHOWS].sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => `<option value="${esc(s.spotifyId)}">${esc(s.name)} (${perShow.get(s.spotifyId) || 0})</option>`).join("");
    yearSel.innerHTML = `<option value="all">Any year</option>` + years(eps).map((y) => `<option>${y}</option>`).join("");
    const params = new URLSearchParams(location.search);
    input.value = params.get("q") || "";
    const pick = (sel, v) => { if (v && [...sel.options].some((o) => o.value === v)) sel.value = v; };
    pick(topicSel, params.get("topic")); pick(showSel, params.get("show")); pick(yearSel, params.get("year")); pick(sortSel, params.get("sort"));
    const draw = () => {
      const q = input.value.trim();
      let list = eps.filter(({ s, ep }) => (topicSel.value === "all" || ep.topics.includes(topicSel.value))
        && (showSel.value === "all" || s.spotifyId === showSel.value)
        && (yearSel.value === "all" || String(ep.date).startsWith(yearSel.value)));
      list = q && sortSel.value === "relevance" ? rankEpisodes(list, q) : (q ? rankEpisodes(list, q) : list).slice()
        .sort((a, b) => (sortSel.value === "oldest" ? -1 : 1) * String(b.ep.date).localeCompare(String(a.ep.date)));
      const words = queryWords(q);
      if (list.length) pagedList(out, list, ({ s, ep }) => episodeItem(s, ep, words));
      else out.innerHTML = `<p class="empty">No episodes match. Try fewer words, another spelling, or “All shows”.</p>`;
      count.textContent = `${list.length.toLocaleString()} of ${eps.length.toLocaleString()} episodes`;
      const url = new URL(location.href);
      const set = (k, v, dflt) => (v && v !== dflt ? url.searchParams.set(k, v) : url.searchParams.delete(k));
      set("q", q); set("topic", topicSel.value, "all"); set("show", showSel.value, "all"); set("year", yearSel.value, "all"); set("sort", sortSel.value, "relevance");
      history.replaceState(history.state, "", url);
    };
    input.addEventListener("input", debounce(draw));
    [topicSel, showSel, yearSel, sortSel].forEach((el) => el.addEventListener("change", draw));
    box.addEventListener("click", (e) => {
      const h = e.target.closest("[data-hint]");
      if (h) { input.value = h.dataset.hint; draw(); }
    });
    draw();
  }

  // One show: its details and every episode, searchable.
  async function renderShow() {
    const box = $("#show-page");
    const id = new URLSearchParams(location.search).get("id");
    const s = SHOWS.find((x) => x.spotifyId === id);
    if (!s) {
      box.innerHTML = `<p class="empty">Show not found. <a href="podcasts.html#shows">See all shows</a>.</p>`;
      return;
    }
    document.title = `${s.name} — all episodes — Gridbase`;
    const eps = await loadShowEpisodes(s);
    const ys = years(eps);
    const topicCount = {};
    eps.forEach(({ ep }) => ep.topics.forEach((t) => { if (t !== "general") topicCount[t] = (topicCount[t] || 0) + 1; }));
    const topTopics = Object.entries(topicCount).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const hours = Math.round(eps.reduce((n, { ep }) => n + (ep.minutes || 0), 0) / 60);
    box.innerHTML = `
      <div class="show-hero" data-embed-host style="--c:${cat(s.category).color}">
        ${artwork(s)}
        <div class="show-hero-text">
          <div class="meta"><a href="podcasts.html#${isWorldShow(s) ? "world-shows" : "shows"}">Podcasts</a><span>${esc(cat(s.category).label)}</span></div>
          <h1>${esc(s.name)}</h1>
          <div class="byline">${esc(s.publisher)}</div>
          <p>${esc(s.description)}</p>
          <div class="show-stats">
            <span><b>${eps.length.toLocaleString()}</b> episodes</span>
            ${ys.length ? `<span>${ys[ys.length - 1] === ys[0] ? ys[0] : `${ys[ys.length - 1]}–${ys[0]}`}</span>` : ""}
            ${hours ? `<span><b>${hours.toLocaleString()}</b> hours</span>` : ""}
          </div>
          ${topTopics.length ? `<div class="chips show-topics">${topTopics.map(([k, n]) => `<button class="chip" data-topic="${k}" aria-pressed="false" style="--c:${cat(k).color}">${esc(cat(k).label)} <span>${n}</span></button>`).join("")}</div>` : ""}
          <div class="embed-slot"></div>
          <div class="show-actions">${playBtn(s, "Play latest on Spotify")}<a class="btn-ghost btn-sm" href="${spotifyShow(s.spotifyId)}">Follow on Spotify ↗</a></div>
        </div>
      </div>
      <div class="toolbar">
        <div class="toolbar-row">
          <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="show-q" type="search" placeholder="Search ${esc(s.name)}…" aria-label="Search this show's episodes"></label>
          <select id="show-year" class="select" aria-label="Year"><option value="all">Any year</option>${ys.map((y) => `<option>${y}</option>`).join("")}</select>
          <select id="show-sort" class="select" aria-label="Sort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        </div>
        <div class="count"><span id="show-count" aria-live="polite"></span></div>
      </div>
      <ul class="ep-list" id="show-episodes"></ul>`;
    const input = $("#show-q"), yearSel = $("#show-year"), sortSel = $("#show-sort"), out = $("#show-episodes");
    let topic = "";
    const draw = () => {
      const q = input.value.trim();
      let list = eps.filter(({ ep }) => (yearSel.value === "all" || String(ep.date).startsWith(yearSel.value)) && (!topic || ep.topics.includes(topic)));
      list = rankEpisodes(list, q);
      if (!q || sortSel.value === "oldest") list = list.slice().sort((a, b) => (sortSel.value === "oldest" ? -1 : 1) * String(b.ep.date).localeCompare(String(a.ep.date)));
      const words = queryWords(q);
      if (list.length) pagedList(out, list, ({ ep }) => episodeItem(s, ep, words, false));
      else out.innerHTML = `<p class="empty">No episodes match.</p>`;
      $("#show-count").textContent = `${list.length.toLocaleString()} ${list.length === 1 ? "episode" : "episodes"}${topic ? ` about ${cat(topic).label}` : ""}`;
    };
    input.addEventListener("input", debounce(draw));
    [yearSel, sortSel].forEach((el) => el.addEventListener("change", draw));
    box.querySelector(".show-topics")?.addEventListener("click", (e) => {
      const c = e.target.closest("[data-topic]");
      if (!c) return;
      topic = topic === c.dataset.topic ? "" : c.dataset.topic;
      box.querySelectorAll(".show-topics .chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.topic === topic)));
      draw();
    });
    draw();
  }

  function renderPodcasts() {
    renderEpisodeBrowser();
    $("#episodes").innerHTML = latestEpisodes().map(episodeRow).join("");
    $("#recommended").innerHTML = SHOWS.filter((s) => !isWorldShow(s)).map(showCard).join("");
    $("#recommended-world").innerHTML = SHOWS.filter(isWorldShow).map(showCard).join("");
  }

  async function renderSearch(feed) {
    const input = $("#q"), out = $("#search-results");
    const archive = await loadArchive();
    input.value = new URLSearchParams(location.search).get("q") || "";
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const url = new URL(location.href);
      q ? url.searchParams.set("q", input.value.trim()) : url.searchParams.delete("q");
      history.replaceState(null, "", url);
      if (!q) {
        out.innerHTML = `<div class="search-hints"><p>Search headlines, summaries and podcast episodes from every source.</p>
          <div class="chips">${["ERCOT battery", "data center demand", "PJM capacity", "lithium", "offshore wind", "transmission permitting", "Latin America"]
            .map((h) => `<button class="chip" data-hint="${esc(h)}">${esc(h)}</button>`).join("")}</div></div>`;
        return;
      }
      const stories = feed.items.filter((i) => matches(storyText(i), q));
      const eps = rankEpisodes(archive, q), words = queryWords(q);
      out.innerHTML = `
        <section class="search-group">
          <div class="section-head"><h2>Stories <span class="count">${stories.length}</span></h2></div>
          ${stories.length ? stories.slice(0, 40).map((i) => card(i, "card-row")).join("") : `<p class="empty">No stories match “${esc(input.value)}”.</p>`}
        </section>
        <section class="search-group">
          <div class="section-head"><h2>Podcast episodes <span class="count">${eps.length}</span></h2></div>
          ${eps.length ? `<ul class="ep-list">${eps.slice(0, 30).map(({ s, ep }) => episodeItem(s, ep, words)).join("")}</ul>
            ${eps.length > 30 ? `<p><a class="btn-ghost" href="podcasts.html?q=${encodeURIComponent(input.value.trim())}#browse">See all ${eps.length.toLocaleString()} episodes →</a></p>` : ""}`
            : `<p class="empty">No podcast episodes match “${esc(input.value)}”.</p>`}
        </section>`;
    };
    input.addEventListener("input", draw);
    out.addEventListener("click", (e) => {
      const h = e.target.closest("[data-hint]");
      if (h) { input.value = h.dataset.hint; draw(); input.focus(); }
    });
    draw();
    input.focus();
  }

  /* ---------- daily briefing (no AI): rank, cluster and connect today's stories ---------- */
  const STOP = new Set(("that this with from have will their into about after over more than what when where which while says said " +
    "could would should first last year years week new news amid also just been were they them your been being here there how why " +
    "energy power".split(" ")));
  const words = (t) => new Set((t || "").toLowerCase().replace(/[^a-z0-9$ ]+/g, " ").split(" ").filter((w) => w.length > 3 && !STOP.has(w)));
  const overlap = (a, b) => { let n = 0; a.forEach((w) => { if (b.has(w)) n++; }); return n; };
  // Topics this briefing leans into (the founder's focus areas).
  const FOCUS = { markets: 2, storage: 2, datacenters: 1.5, transmission: 1.5, policy: 1, renewables: 1, nuclear: 1, minerals: 1 };

  function buildBriefing(feed) {
    const energy = feed.items.filter((i) => !isWorld(i));
    let hours = 36, pool = [];
    while (hours <= 168) {
      pool = energy.filter((i) => Date.now() - toDate(i.date) < hours * 3600000);
      if (pool.length >= 12) break;
      hours *= 2;
    }
    if (pool.length < 5) pool = energy.slice(0, 40);
    // Group stories that several publications wrote about the same development.
    const sigs = new Map(pool.map((i) => [i, words(`${i.title} ${i.summary || ""}`)]));
    const clusters = [];
    pool.forEach((i) => {
      const t = words(i.title);
      const home = clusters.find((c) => c.items.some((j) => j.source !== i.source &&
        (overlap(t, words(j.title)) >= 3 || overlap(sigs.get(i), sigs.get(j)) >= 6)));
      home ? home.items.push(i) : clusters.push({ items: [i] });
    });
    clusters.forEach((c) => {
      const lead = c.items.find((i) => i.kind === "analysis") || c.items[0];
      const ageH = (Date.now() - toDate(lead.date)) / 3600000;
      const sources = new Set(c.items.map((i) => i.source)).size;
      c.lead = lead;
      c.score = sources * 3 + (FOCUS[lead.category] || 0) + (lead.tags || []).filter((t) => t !== "Latin America").length * 1.5
        + (lead.kind === "analysis" ? 1 : 0) + (lead.summary ? 0.5 : 0) - Math.min(ageH, 72) / 24 - (lead.category === "general" ? 1.5 : 0)
        // Newsletter roundups ("🌎 Weekly digest #321") are not single developments.
        - (/^[^\p{L}\p{N}"'‘“$]/u.test(lead.title) || /#\d+\b|\bweekly\b|\broundup\b|\bdigest\b/i.test(lead.title) ? 3 : 0);
    });
    clusters.sort((a, b) => b.score - a.score);
    const picks = [], perTopic = {};
    for (const c of clusters) {
      const k = c.lead.category;
      if ((perTopic[k] || 0) >= 2) continue;
      perTopic[k] = (perTopic[k] || 0) + 1;
      picks.push(c);
      if (picks.length === 5) break;
    }
    // Related stories and a podcast episode for each pick.
    const used = new Set(picks.flatMap((c) => c.items));
    const eps = allEpisodes().filter(({ ep }) => Date.now() - toDate(ep.date) < 45 * 86400000);
    picks.forEach((c) => {
      const sig = sigs.get(c.lead);
      c.related = energy.filter((i) => !used.has(i) && (i.topics.includes(c.lead.category) || (c.lead.tags || []).some((t) => i.tags.includes(t))))
        .map((i) => ({ i, n: overlap(sig, words(`${i.title} ${i.summary || ""}`)) })).filter((x) => x.n >= 3)
        .sort((a, b) => b.n - a.n).slice(0, 2).map((x) => x.i);
      c.related.forEach((i) => used.add(i));
      const best = eps.map(({ s, ep }) => ({ s, ep, n: overlap(sig, words(`${ep.title} ${ep.blurb || ""}`))
        + ((ep.tags || []).some((t) => (c.lead.tags || []).includes(t)) ? 2 : 0) + ((ep.topics || []).includes(c.lead.category) ? 1 : 0) }))
        .filter((x) => x.n >= 3).sort((a, b) => b.n - a.n)[0];
      c.episode = best || null;
    });
    // Themes across everything in the window.
    const topicCount = {}, tagCount = {};
    pool.forEach((i) => {
      i.topics.forEach((t) => { if (t !== "general") topicCount[t] = (topicCount[t] || 0) + 1; });
      i.tags.forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; });
    });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    return { picks, hours, total: pool.length, sources: new Set(pool.map((i) => i.source)).size,
      themes: top(topicCount, 4), tags: top(tagCount, 4) };
  }

  function renderBriefing(feed) {
    const box = $("#briefing");
    if (!feed.items.length) { box.innerHTML = emptyMsg(feed); return; }
    const b = buildBriefing(feed);
    const minutes = Math.max(6, b.picks.length * 2);
    const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    box.innerHTML = `
      <header class="brief-head">
        <div class="meta">${esc(today)}</div>
        <h1>Today in energy</h1>
        <p class="brief-sub">${b.picks.length} developments that matter, picked from ${b.total} stories across ${b.sources} sources
          in the last ${b.hours <= 36 ? "day and a half" : b.hours <= 72 ? "3 days" : "week"}. About ${minutes} minutes.</p>
        <div class="brief-progress" aria-live="polite"><span class="bar"><span></span></span><span class="label"></span></div>
      </header>
      <ol class="brief-list">${b.picks.map((c, n) => {
        const i = c.lead, others = [...new Set(c.items.filter((x) => x !== i).map((x) => x.source))];
        return `<li class="brief-item" data-story="${esc(i.url)}" style="--c:${cat(i.category).color}">
          <div class="brief-num" aria-hidden="true">${n + 1}</div>
          <div class="brief-body">
            <div class="meta">${tag(i.category)}${mtags(i)}<span>${ago(i.date)}</span>${saveBtn(storyEntry(i))}</div>
            <h2><a href="${esc(i.url)}">${esc(i.title)} ↗</a></h2>
            ${i.summary ? `<p>${esc(i.summary)}</p>` : ""}
            <div class="brief-src"><strong>${esc(i.source)}</strong>${others.length ? ` · also covered by ${others.map((o) => {
              const x = c.items.find((y) => y.source === o);
              return `<a href="${esc(x.url)}">${esc(o)}</a>`;
            }).join(", ")}` : ""}</div>
            ${c.related.length ? `<div class="brief-related"><span>Related</span>${c.related.map((r) =>
              `<a href="${esc(r.url)}" data-story="${esc(r.url)}">${esc(r.title)} <small>${esc(r.source)}</small></a>`).join("")}</div>` : ""}
            ${c.episode ? `<div class="brief-listen"><span>Listen</span><a href="${esc(c.episode.ep.url || spotifySearch(c.episode.s, c.episode.ep))}">
              ${esc(c.episode.ep.title)} <small>${esc(c.episode.s.name)}${c.episode.ep.minutes ? ` · ${mins(c.episode.ep.minutes)}` : ""}</small></a></div>` : ""}
          </div>
        </li>`;
      }).join("")}</ol>
      <section class="brief-themes">
        <h2>Today's themes</h2>
        <p>${b.themes.length ? `Most of today's coverage was about ${b.themes.map(([k, n], j) =>
          `<a href="news.html?cat=${k}&amp;when=week">${esc(cat(k).label.toLowerCase())}</a> (${n})${j < b.themes.length - 2 ? ", " : j === b.themes.length - 2 ? " and " : ""}`).join("")}.` : ""}
          ${b.tags.length ? ` Markets and regions in the news: ${b.tags.map(([t, n]) => `<a href="news.html?tag=${encodeURIComponent(t)}">${esc(t)}</a> (${n})`).join(", ")}.` : ""}</p>
        <p class="brief-note">Picked automatically by how many publications covered a development, how recent it is and how central its topic is. No AI involved.</p>
        <div class="brief-next"><a class="btn" href="news.html?when=day">All of today's news</a><a class="btn-ghost" href="podcasts.html#browse">Browse podcast episodes</a></div>
      </section>`;
    const update = () => {
      const read = readSet(), done = b.picks.filter((c) => read.has(c.lead.url)).length;
      box.querySelector(".brief-progress .bar span").style.width = `${(done / Math.max(b.picks.length, 1)) * 100}%`;
      box.querySelector(".brief-progress .label").textContent = done === b.picks.length ? "All caught up ✓" : `${done} of ${b.picks.length} read`;
    };
    update();
    box.addEventListener("click", () => setTimeout(update, 0));
    window.addEventListener("pageshow", update);
  }

  function renderLibrary() {
    const out = $("#library-list"), filters = $("#library-filters"), count = $("#library-count");
    let show = "all", coll = "all";
    const collRow = $("#library-collections");
    const draw = () => {
      const lib = libraryItems();
      const names = [...new Set(lib.map((e) => (e.collection || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      if (coll !== "all" && !names.includes(coll)) coll = "all";
      collRow.hidden = !names.length;
      collRow.innerHTML = `<span class="chips-label">Collections</span>` + ["all", ...names].map((n) =>
        `<button class="chip chip-coll" data-coll="${esc(n)}" aria-pressed="${n === coll}">${n === "all" ? "Everything" : esc(n)} <small>${
          n === "all" ? lib.length : lib.filter((e) => (e.collection || "").trim() === n).length}</small></button>`).join("");
      $("#collection-names").innerHTML = names.map((n) => `<option value="${esc(n)}">`).join("");
      filters.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === show)));
      const list = lib.filter((e) => (show === "all" || e.type === show) && (coll === "all" || (e.collection || "").trim() === coll));
      count.textContent = `${lib.length} saved`;
      out.innerHTML = list.length ? list.map((e) => `<li class="lib-item" data-key="${esc(e.key)}" style="--c:${cat(e.category).color}">
          <div class="lib-main">
            <div class="meta">${tag(e.category)}<span>${e.type === "episode" ? "Podcast episode" : kindLabel(e.kind)}</span>
              <span>${esc(e.source)}</span>${e.date ? `<span>${fmtDate(e.date)}</span>` : ""}${e.minutes ? `<span>${mins(e.minutes)}</span>` : ""}</div>
            <h3><a href="${esc(e.url)}">${esc(e.title)} ↗</a></h3>
            <textarea class="lib-note" rows="2" placeholder="Add a note…" aria-label="Note for ${esc(e.title)}">${esc(e.note || "")}</textarea>
            <label class="lib-coll"><span>Collection</span><input class="lib-coll-input" list="collection-names" value="${esc(e.collection || "")}"
              placeholder="e.g. BESS economics" aria-label="Collection for ${esc(e.title)}"></label>
            <small class="lib-saved">Saved ${fmtDate(e.savedAt)}</small>
          </div>
          <button class="btn-ghost btn-sm lib-remove" type="button">Remove</button>
        </li>`).join("")
        : `<div class="empty lib-empty"><p><strong>${lib.length ? "Nothing here yet." : "Your library is empty."}</strong></p>
           <p>Press <span class="save-demo">Save</span> on any story or podcast episode to keep it here. Everything stays in this browser, with no account needed.</p>
           <p><a class="btn btn-sm" href="news.html">Browse news</a> <a class="btn-ghost btn-sm" href="podcasts.html#browse">Browse episodes</a></p></div>`;
    };
    filters.addEventListener("click", (e) => {
      const b = e.target.closest(".chip");
      if (b) { show = b.dataset.show; draw(); }
    });
    collRow.addEventListener("click", (e) => {
      const b = e.target.closest(".chip-coll");
      if (b) { coll = b.dataset.coll; draw(); }
    });
    out.addEventListener("change", (e) => {
      const inp = e.target.closest(".lib-coll-input");
      if (inp) { setField(inp.closest(".lib-item").dataset.key, "collection", inp.value.trim()); draw(); }
    });
    out.addEventListener("click", (e) => {
      const b = e.target.closest(".lib-remove");
      if (b) { toggleSaved({ key: b.closest(".lib-item").dataset.key }, false); draw(); }
    });
    let t;
    out.addEventListener("input", (e) => {
      const ta = e.target.closest(".lib-note");
      if (!ta) return;
      clearTimeout(t);
      t = setTimeout(() => setField(ta.closest(".lib-item").dataset.key, "note", ta.value), 300);
    });
    $("#library-export").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(libraryItems(), null, 2)], { type: "application/json" });
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "gridbase-library.json" });
      a.click();
      URL.revokeObjectURL(a.href);
    });
    draw();
  }

  function renderAbout(feed) {
    const list = feed.sources || [];
    $("#source-list").innerHTML = list.length
      ? list.map((s) => `<li class="source-item">
          <a href="${esc(s.site)}" ${newTab}><strong>${esc(s.name)}</strong> ↗</a>
          <span>${kindLabel(s.kind)} · ${s.count} ${s.count === 1 ? "story" : "stories"} now${s.ok ? "" : " · feed temporarily unavailable"}</span>
        </li>`).join("")
      : emptyMsg(feed);
    $("#podcast-list").innerHTML = SHOWS.map((s) =>
      `<li class="source-item"><a href="${spotifyShow(s.spotifyId)}" ${newTab}><strong>${esc(s.name)}</strong> ↗</a><span>${esc(s.publisher)}</span></li>`).join("");
    $("#updated").textContent = updatedText(feed);
  }

  /* ---------- read markers (saved only in this browser) ---------- */
  const READ_KEY = "gridbase-read";
  function readSet() {
    try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]")); } catch (e) { return new Set(); }
  }
  function markRead(url) {
    const set = readSet();
    set.delete(url);
    set.add(url);
    try { localStorage.setItem(READ_KEY, JSON.stringify([...set].slice(-1500))); } catch (e) {}
  }
  function applyReadMarkers() {
    const set = readSet();
    document.querySelectorAll("[data-story]").forEach((el) => {
      const read = set.has(el.dataset.story);
      el.classList.toggle("is-read", read);
      const meta = el.querySelector(".meta, .row-meta");
      const badge = meta && meta.querySelector(".read-badge");
      if (read && meta && !badge) meta.insertAdjacentHTML("beforeend", '<span class="read-badge">✓ Read</span>');
      if (!read && badge) badge.remove();
    });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-story] a[href]");
    if (a && !a.classList.contains("tag")) { markRead(a.closest("[data-story]").dataset.story); applyReadMarkers(); }
  });
  // Coming back with the Back button can restore an old copy of the page: refresh the markers.
  window.addEventListener("pageshow", applyReadMarkers);
  new MutationObserver(() => applyReadMarkers()).observe(document.body, { childList: true, subtree: true });

  /* ---------- library: saved stories and episodes (this browser only) ---------- */
  const LIB_KEY = "gridbase-library";
  function libraryItems() {
    try { return JSON.parse(localStorage.getItem(LIB_KEY) || "[]"); } catch (e) { return []; }
  }
  function writeLibrary(list) {
    try { localStorage.setItem(LIB_KEY, JSON.stringify(list.slice(0, 2000))); } catch (e) {}
    applySaved();
  }
  function toggleSaved(entry, on) {
    const list = libraryItems().filter((e) => e.key !== entry.key);
    if (on) list.unshift({ ...entry, savedAt: new Date().toISOString(), note: "" });
    writeLibrary(list);
  }
  function setField(key, field, value) {
    try {
      const list = libraryItems();
      const e = list.find((x) => x.key === key);
      if (e) { e[field] = value; localStorage.setItem(LIB_KEY, JSON.stringify(list)); }
    } catch (err) {}
  }
  function applySaved() {
    const keys = new Set(libraryItems().map((e) => e.key));
    document.querySelectorAll(".save-btn").forEach((b) => {
      let key;
      try { key = JSON.parse(b.dataset.save).key; } catch (e) { return; }
      const on = keys.has(key);
      if (b.getAttribute("aria-pressed") !== String(on)) {
        b.setAttribute("aria-pressed", String(on));
        b.querySelector("span").textContent = on ? "Saved" : "Save";
        b.title = on ? "Remove from your Library" : "Save to your Library";
      }
    });
    document.querySelectorAll(".lib-count").forEach((c) => {
      if (c.textContent !== String(keys.size)) c.textContent = keys.size;
      c.hidden = !keys.size;
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".save-btn");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    let entry;
    try { entry = JSON.parse(b.dataset.save); } catch (err) { return; }
    toggleSaved(entry, b.getAttribute("aria-pressed") !== "true");
  }, true);
  window.addEventListener("pageshow", applySaved);
  window.addEventListener("storage", (e) => { if (e.key === LIB_KEY) applySaved(); });
  let savedQueued = false;
  new MutationObserver(() => {
    if (savedQueued) return;
    savedQueued = true;
    requestAnimationFrame(() => { savedQueued = false; applySaved(); });
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- tabs: sections marked data-tab become a tab bar ---------- */
  function setupTabs() {
    const panels = [...document.querySelectorAll("[data-tab]")];
    if (panels.length < 2) return;
    const ids = panels.map((p) => p.dataset.tab);
    const bar = document.createElement("nav");
    bar.className = "tabbar";
    bar.setAttribute("aria-label", "Sections");
    bar.innerHTML = `<div class="wrap tabs" role="tablist">${panels.map((p) =>
      `<button role="tab" id="tab-${p.dataset.tab}" aria-controls="panel-${p.dataset.tab}" data-target="${p.dataset.tab}">${p.dataset.tabLabel}</button>`).join("")}</div>`;
    panels[0].before(bar);
    panels.forEach((p) => {
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", `tab-${p.dataset.tab}`);
      if (!p.id) p.id = `panel-${p.dataset.tab}`;
      else bar.querySelector(`[data-target="${p.dataset.tab}"]`).setAttribute("aria-controls", p.id);
    });
    const show = (id, focus) => {
      if (!ids.includes(id)) id = ids[0];
      panels.forEach((p) => (p.hidden = p.dataset.tab !== id));
      bar.querySelectorAll("[role=tab]").forEach((b) => {
        const on = b.dataset.target === id;
        b.setAttribute("aria-selected", String(on));
        b.tabIndex = on ? 0 : -1;
        if (on) {
          if (focus) b.focus();
          b.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      });
      // Keep the tab bar in view when switching from further down the page.
      const top = bar.getBoundingClientRect().top + window.scrollY - ($(".site-header")?.offsetHeight || 64);
      if (window.scrollY > top) window.scrollTo({ top });
    };
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[role=tab]");
      if (!b) return;
      if (location.hash.slice(1) !== b.dataset.target) history.pushState(null, "", `#${b.dataset.target}`);
      show(b.dataset.target);
    });
    bar.addEventListener("keydown", (e) => {
      const i = ids.indexOf(bar.querySelector("[aria-selected=true]").dataset.target);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      const id = ids[(next + ids.length) % ids.length];
      history.replaceState(null, "", `#${id}`);
      show(id, true);
    });
    window.addEventListener("popstate", () => show(location.hash.slice(1)));
    // Swipe left or right on a section to move to the next or previous tab (phones).
    let sx = 0, sy = 0, st = 0;
    const main = $("main");
    main.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; st = Date.now();
      if (e.target.closest("input, select, textarea, .tabs, .chips, iframe, audio, .miniplayer, [data-noswipe]")) st = 0;
    }, { passive: true });
    main.addEventListener("touchend", (e) => {
      if (!st || Date.now() - st > 600) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
      const i = ids.indexOf(bar.querySelector("[aria-selected=true]").dataset.target);
      const j = i + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= ids.length) return;
      history.replaceState(null, "", `#${ids[j]}`);
      panels.forEach((p) => p.classList.remove("slide-from-left", "slide-from-right"));
      show(ids[j]);
      panels[j].classList.add(dx < 0 ? "slide-from-right" : "slide-from-left");
    }, { passive: true });
    show(location.hash.slice(1));
    // A link to an anchor on this page (e.g. #world-shows) should not jump past the tabs.
    if (ids.includes(location.hash.slice(1))) window.scrollTo(0, 0);
  }

  /* ---------- installable app (service worker + install button) ---------- */
  function setupApp() {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    let deferred = null;
    const btn = document.createElement("button");
    btn.className = "btn btn-sm install-btn";
    btn.type = "button";
    btn.hidden = true;
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>Install the Gridbase app';
    $(".footer-inner > div")?.append(btn);
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
    btn.addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      btn.hidden = true;
    });
    window.addEventListener("appinstalled", () => { btn.hidden = true; });
    const offline = () => document.body.classList.toggle("is-offline", !navigator.onLine);
    window.addEventListener("online", offline);
    window.addEventListener("offline", offline);
    offline();
  }

  /* ---------- boot ---------- */
  renderChrome();
  setupApp();
  setupTabs();
  wireEmbeds();
  wireAudio();
  if (page === "show") loadPodcasts().then(renderShow);
  if (page === "podcasts") loadPodcasts().then(renderPodcasts);
  if (page === "library") renderLibrary();
  if (page === "briefing") Promise.all([loadFeed(), loadPodcasts()]).then(([feed]) => renderBriefing(feed));
  if (page === "search") Promise.all([loadFeed(), loadPodcasts()]).then(([feed]) => renderSearch(feed));
  applySaved();
  if (["home", "news", "world", "about"].includes(page)) {
    Promise.all([loadFeed(), ["home", "about", "world"].includes(page) ? loadPodcasts() : null]).then(([feed]) => {
      if (page === "home") renderHome(feed);
      if (page === "news") renderListing(feed, null);
      if (page === "world") {
        $("#world-episodes").innerHTML = latestEpisodes(isWorldShow).slice(0, 4).map(episodeRow).join("");
        renderListing(feed, "world");
      }
      if (page === "about") renderAbout(feed);
    });
  }
})();
