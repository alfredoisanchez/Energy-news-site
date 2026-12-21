#!/usr/bin/env python3
"""Refresh the latest episode of every show in assets/data/podcasts.json.

For each show:
  1. If it has no "feed" yet, find its public RSS feed through Apple's free podcast directory
     (iTunes Search API, no key) by matching the show name, and save it. To pin a feed by hand,
     set "feed" yourself and it will be used as-is.
  2. Read the feed: the newest episode goes in "latest" (title, date, length, cover, show notes) and
     the last 10 go in "episodes" (title, date, length, link, short blurb, topics and tags).
  3. Store the show's cover from Spotify in "artwork" (small, reliable image; used first on the site).
  4. Every episode in the feed goes into the searchable archive, assets/data/episodes.json. The archive
     is merged with the previous one, so episodes stay listed after a feed stops carrying them.
If anything fails for a show, its previous details are kept. Standard library only.
"""
import html
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

from taxonomy import classify

OUT = Path(__file__).resolve().parent.parent / "assets" / "data" / "podcasts.json"
ARCHIVE = OUT.with_name("episodes.json")
TEXT_KEPT = 600  # characters of show notes kept per archived episode, for search
UA = {"User-Agent": "Mozilla/5.0 (compatible; GridbaseFeedReader/1.0)"}
ITUNES = "{http://www.itunes.com/dtds/podcast-1.0.dtd}"
CONTENT = "{http://purl.org/rss/1.0/modules/content/}"


def get(url, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def spotify_cover(spotify_id):
    """Show cover from Spotify's public oEmbed endpoint (small image on Spotify's CDN, no key)."""
    url = "https://open.spotify.com/oembed?url=" + urllib.parse.quote(
        f"https://open.spotify.com/show/{spotify_id}", safe="")
    thumb = json.loads(get(url, timeout=20)).get("thumbnail_url", "")
    return thumb if thumb.startswith("https://") else ""


def norm(s):
    s = re.sub(r"[^a-z0-9 ]+", " ", html.unescape(s or "").lower())
    return " ".join(w for w in s.split() if w != "the")


def find_feed(show):
    want, pub = norm(show["name"]), set(norm(show.get("publisher")).split())
    best, best_score = None, 0
    for term in (show["name"], f"{show['name']} {show.get('publisher', '')}"):
        q = urllib.parse.urlencode({"term": term, "media": "podcast", "entity": "podcast", "limit": 25})
        for r in json.loads(get(f"https://itunes.apple.com/search?{q}")).get("results", []):
            name, feed = norm(r.get("collectionName")), r.get("feedUrl", "")
            if not feed:
                continue
            score = (3 if name == want else 2 if name.startswith(want) or want.startswith(name)
                     else 1 if want in name or name in want else 0)
            if score and pub & set(norm(r.get("artistName")).split()):
                score += 2  # publisher matches too
            if score > best_score:
                best, best_score = feed, score
        if best_score >= 3:
            break
    return best


EPISODES_KEPT = 10


def duration_minutes(value):
    """itunes:duration is seconds, MM:SS or HH:MM:SS."""
    parts = [p for p in (value or "").strip().split(":") if p.strip().isdigit()]
    if not parts:
        return 0
    secs = 0
    for p in parts:
        secs = secs * 60 + int(p)
    if len(parts) == 1 and secs < 400:  # a bare number this small is already minutes
        secs *= 60
    return max(1, round(secs / 60))


def plain(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text or ""))).strip()


WORLD_CATS = ("geopolitics", "development")


def topics_for(title, notes, show):
    """Topics for an episode. World shows keep their own category first and are read by title only;
    energy shows are read from the title and the opening of the notes (ads tend to come later)."""
    world = show.get("category") in WORLD_CATS
    category, topics, tags = classify(title, (notes or "")[:600], world=world)
    if world:
        topics = [show["category"], *[t for t in topics if t != show["category"]]]
        category = show["category"]
    return category, topics, tags


def feed_episodes(feed_url, show):
    """Every episode in a feed, newest first, each with its show notes and audio file."""
    root = ET.fromstring(get(feed_url))
    channel = root.find("channel")
    show_img = ""
    if channel is not None:
        el = channel.find(f"{ITUNES}image")
        show_img = (el.get("href") if el is not None else "") or channel.findtext("image/url", "")
    episodes = []
    for it in root.iter("item"):
        try:
            d = parsedate_to_datetime(it.findtext("pubDate", "")).astimezone(timezone.utc).date().isoformat()
        except (TypeError, ValueError, IndexError):
            continue
        title = re.sub(r"\s+", " ", html.unescape(it.findtext("title", ""))).strip()
        if not title:
            continue
        notes = plain(it.findtext(f"{CONTENT}encoded") or it.findtext("description")
                      or it.findtext(f"{ITUNES}summary") or "")
        el = it.find(f"{ITUNES}image")
        image = (el.get("href") if el is not None else "") or show_img
        enc = it.find("enclosure")
        audio = (enc.get("url") or "").strip() if enc is not None else ""
        link = (it.findtext("link") or "").strip()
        category, topics, tags = topics_for(title, notes, show)
        episodes.append({
            "title": title, "date": d, "minutes": duration_minutes(it.findtext(f"{ITUNES}duration")),
            "url": link if link.startswith("https://") else "",
            "audio": audio if audio.startswith("https://") else "",
            "blurb": notes if len(notes) <= 280 else notes[:280].rsplit(" ", 1)[0].rstrip(",.;:") + "…",
            "notes": notes[:4000], "image": image if image.startswith("https://") else "",
            "category": category, "topics": topics, "tags": tags,
        })
    episodes.sort(key=lambda e: e["date"], reverse=True)
    return episodes


def archive_entry(show_id, ep):
    """Compact archive record: short keys keep episodes.json small."""
    text = ep["notes"] if len(ep["notes"]) <= TEXT_KEPT else ep["notes"][:TEXT_KEPT].rsplit(" ", 1)[0] + "…"
    rec = {"s": show_id, "t": ep["title"], "d": ep["date"]}
    if ep["minutes"]:
        rec["m"] = ep["minutes"]
    if ep["url"]:
        rec["u"] = ep["url"]
    if ep["audio"]:
        rec["a"] = ep["audio"]
    if text:
        rec["x"] = text
    if ep["topics"]:
        rec["k"] = ep["topics"]
    if ep["tags"]:
        rec["g"] = ep["tags"]
    return rec


def merge_archive(old, fresh_by_show):
    """Fresh feed episodes replace the archived copies; archived episodes a feed no longer carries stay."""
    key = lambda r: (r["s"], r["t"].casefold(), r["d"])
    merged = {key(r): r for r in old if r.get("s") and r.get("t") and r.get("d")}
    for recs in fresh_by_show.values():
        for r in recs:
            merged[key(r)] = r
    return sorted(merged.values(), key=lambda r: (r["d"], r["s"], r["t"]), reverse=True)


def main():
    data = json.loads(OUT.read_text())
    before = json.dumps(data["shows"])
    archive = json.loads(ARCHIVE.read_text()) if ARCHIVE.exists() else {}
    fresh = {}
    for show in data["shows"]:
        try:
            show["artwork"] = spotify_cover(show["spotifyId"]) or show.get("artwork", "")
        except Exception as exc:
            print(f"FAIL {show['name']} cover: {type(exc).__name__}: {exc}"[:200])
        try:
            if not show.get("feed"):
                show["feed"] = find_feed(show) or ""
                print(f"{show['name']}: feed {'found ' + show['feed'] if show['feed'] else 'NOT FOUND'}")
            if show["feed"]:
                eps = feed_episodes(show["feed"], show)
                if eps:
                    fresh[show["spotifyId"]] = [archive_entry(show["spotifyId"], e) for e in eps]
                    ep, old = eps[0], show.get("latest", {})
                    new = {k: ep[k] for k in ("title", "date", "minutes", "url", "notes")}
                    new["image"] = ep["image"] or old.get("image", "")
                    if old.get("summaryFor") == ep["title"]:  # same episode: keep its AI summary
                        new.update(summary=old.get("summary", ""), summaryFor=old["summaryFor"])
                    show["latest"] = new
                    # Recent episodes for browsing and search (short blurb, no full notes).
                    show["episodes"] = [{k: v for k, v in e.items() if k not in ("notes", "image")}
                                        for e in eps[:EPISODES_KEPT]]
                    print(f"OK   {show['name']}: {len(eps)} episodes in feed, newest {ep['date']} {ep['title'][:60]}")
                else:
                    print(f"FAIL {show['name']}: no episodes in feed")
        except Exception as exc:
            print(f"FAIL {show['name']}: {type(exc).__name__}: {exc}"[:200])
    from datetime import datetime
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    ids = {s["spotifyId"] for s in data["shows"]}
    old_eps = [r for r in archive.get("episodes", []) if r.get("s") in ids]  # drop shows no longer listed
    episodes = merge_archive(old_eps, fresh)
    # Re-tag every archived episode, so changes to the taxonomy apply to old episodes too.
    by_id = {s["spotifyId"]: s for s in data["shows"]}
    for r in episodes:
        _, topics, tags = topics_for(r["t"], r.get("x", ""), by_id[r["s"]])
        r.pop("k", None); r.pop("g", None)
        if topics:
            r["k"] = topics
        if tags:
            r["g"] = tags
    if episodes != archive.get("episodes"):
        counts = {}
        for r in episodes:
            counts[r["s"]] = counts.get(r["s"], 0) + 1
        ARCHIVE.write_text(json.dumps({"updatedAt": now, "counts": counts, "episodes": episodes},
                                      ensure_ascii=False, separators=(",", ":")) + "\n")
        print(f"Saved episodes.json: {len(episodes)} episodes")
    if json.dumps(data["shows"]) != before:
        data["updatedAt"] = now
        OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        print("Saved podcasts.json")
    else:
        print("No changes.")


if __name__ == "__main__":
    main()
