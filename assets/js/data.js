/*
 * Site settings and topics.
 *
 * News and analysis headlines are NOT stored here: they come from assets/data/feeds.json, which
 * scripts/fetch_feeds.py refreshes every 3 hours from real publishers' feeds (see README).
 */

const SITE = {
  name: "Gridbase",
  tagline: "Energy news, analysis & podcasts",
  description: "Energy news, analysis and podcasts in one place.",
};

/* Topics. Stories and episodes are tagged with these keys by scripts/taxonomy.py. */
const CATEGORIES = {
  markets:      { label: "Markets & Grid Ops",   color: "#4c7bd9" },
  storage:      { label: "Battery Storage",      color: "#7c6cf0" },
  renewables:   { label: "Solar & Renewables",   color: "#e3a21a" },
  datacenters:  { label: "Data Centers & Demand", color: "#0f9bb5" },
  transmission: { label: "Transmission",         color: "#5a6fd6" },
  nuclear:      { label: "Nuclear",              color: "#e0567a" },
  fossil:       { label: "Oil, Gas & Coal",      color: "#8a6a4f" },
  minerals:     { label: "Critical Minerals",    color: "#b07a2a" },
  ev:           { label: "EVs & Transport",      color: "#2fb67c" },
  policy:       { label: "Policy & Regulation",  color: "#3d5a99" },
  general:      { label: "Energy",               color: "#5f6b7a" },
  geopolitics:  { label: "Geopolitics",          color: "#b5523b" },
  development:  { label: "Development",          color: "#2a8c8c" },
};

/* Old topic keys still used in shared links. */
const CATEGORY_ALIASES = { solar: "renewables", wind: "renewables", oilgas: "fossil" };

/* Market and region tags (grid operators first). */
const TAGS = ["ERCOT", "PJM", "MISO", "CAISO", "SPP", "NYISO", "ISO-NE", "Latin America"];

/* Podcasts live in assets/data/podcasts.json (shows you pick; latest episodes refresh automatically). */
