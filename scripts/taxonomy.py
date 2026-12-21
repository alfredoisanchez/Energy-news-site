"""Gridbase taxonomy: topics, market tags and region tags, shared by the news and podcast fetchers.

Every story or episode gets:
  category  the main topic (one key of TOPICS, or "general")
  topics    every topic it mentions, strongest first (used for topic filters)
  tags      grid operators / markets (ERCOT, PJM, ...) and regions (Latin America) it mentions

Matching is by keywords, so it is fast and free; a headline counts three times as much as its summary.
Keep the keys in step with CATEGORIES and TAGS in assets/js/data.js.
"""
import re

# Order matters only for ties: earlier topics win. Patterns are deliberately specific: a word that is
# common outside energy ("policy", "court", "AI", "gas" in "greenhouse gas") would tag the wrong stories.
TOPICS = {
    # Grid operators (ERCOT, PJM, ...) are matched by TAGS below, in capitals only, and add "markets".
    "markets": r"\bRTOs?\b|\bISOs?\b|wholesale (power|electricity|market)|capacity (market|auction|prices?)|"
               r"(power|electricity|energy) (prices?|markets?|bills?|rates?|costs?)|ancillary services|"
               r"grid operators?|grid reliability|resource adequacy|blackouts?|power outages?|peak demand|"
               r"load forecast|utility bills?|rate cases?|affordability",
    "storage": r"batter(y|ies)|energy storage|\bbess\b|long[- ]duration storage|\bldes\b|pumped hydro|"
               r"virtual power plants?|\bvpps?\b",
    "renewables": r"\bsolar\b|photovoltaic|\bpv\b|perovskite|\bwind (power|farms?|energy|turbines?|projects?)\b|"
                  r"offshore wind|onshore wind|wind and solar|solar and wind|geothermal|hydropower|hydroelectric|"
                  r"renewables?|clean (energy|power|electricity)",
    "nuclear": r"\bnuclear\b|"  # on world sources classify() only counts power-sector wording
               r"reactors?\b|\bsmrs?\b|small modular|uranium|fusion|fission|NuScale|Westinghouse|\bNRC\b",
    "fossil": r"\boil\b|natural gas|(?<!greenhouse )(?<!greenhouse-)\bgas(-fired|-powered| (prices?|plants?|turbines?|"
              r"production|exports?|supply|supplies|fields?|pipelines?|power|demand|generation))|diesel|"
              r"gasoline|jet fuel|fuel (prices|exports|imports)|\blng\b|crude|\bopec|"
              r"petroleum|(oil|gas) pipelines?|drilling|refiner(y|ies)|shale|brent|\bwti\b|\bcoal\b|"
              r"fossil fuels?|upstream|offshore (oil|gas)",
    "datacenters": r"data ?cent(er|re)s?|hyperscalers?|load growth|(electricity|power|energy) demand|demand growth|"
                   r"large loads?|\bAI (data|power|demand|boom|load|energy|infrastructure)|"
                   r"(power|energy)[- ]hungry",
    "transmission": r"transmission (lines?|projects?|planning|grid|capacity|system|buildout|expansion)|"
                    r"\btransmission\b(?= (and|&) )|interconnection (queues?|requests?|process)?|power lines?|"
                    r"substations?|grid transformers?|\bhvdc\b|reconductor|grid infrastructure|"
                    r"distribution (grid|system|network)|grid (upgrades?|expansion|modernization)",
    "minerals": r"lithium|cobalt|nickel|graphite|\bcopper\b|rare earths?|critical minerals?|polysilicon|"
                r"battery (materials|metals|minerals)|(lithium|copper|nickel|cobalt|uranium) min(e|es|ing)",
    "ev": r"electric vehicles?|\bevs?\b|ev charging|charging (stations?|networks?|infrastructure|depots?)|robotaxis?|"
          r"\bchargers?\b|\btesla\b|e-bikes?|electric (cars?|trucks?|bus(es)?|fleets?)",
    "policy": r"\bferc\b|\bdoe\b|department of energy|\bepa\b|\bcongress|senate|regulat(ors?|ory|ion)|"
              r"legislat|\btariffs?\b|tax credits?|\bira\b|inflation reduction act|permitting|"
              r"executive order|white house|(energy|climate|clean energy|industrial) polic(y|ies)|"
              r"public utilit(y|ies) commissions?|\bpucs?\b|state (legislature|lawmakers)|cop\d+",
}
TOPIC_RE = {k: re.compile(v, re.I) for k, v in TOPICS.items()}

# Market and region tags. Grid-operator acronyms are matched in capitals only ("MISO", not "miso soup").
TAGS = {
    "ERCOT": r"\bERCOT\b|Electric Reliability Council of Texas",
    "PJM": r"\bPJM\b",
    "MISO": r"\bMISO\b|Midcontinent Independent System Operator",
    "CAISO": r"\bCAISO\b|California ISO\b|California Independent System Operator",
    "SPP": r"\bSPP\b|Southwest Power Pool",
    "NYISO": r"\bNYISO\b|New York ISO\b|New York Independent System Operator",
    "ISO-NE": r"\bISO-NE\b|ISO New England",
    "Latin America": r"Latin America|\bLatAm\b|\bBrazil|\bMexic(o|an)|\bChile|\bArgentin|\bColombia|\bPeru\b|"
                     r"\bPeruvian|\bCaribbean|\bUruguay|\bEcuador|\bBolivia|\bVenezuela|\bPanama|\bGuatemala|"
                     r"Costa Rica|Dominican Republic|Puerto Ric|\bHonduras|\bParaguay|\bEl Salvador|\bNicaragua",
}
TAG_RE = {k: re.compile(v) for k, v in TAGS.items()}


# A topic is added when it appears in the headline or the summary (podcasts: the opening of the show notes,
# before sponsor reads). Raise MIN_SCORE to 2 to require a repeated mention in the summary.
TITLE_WEIGHT, MIN_SCORE = 3, 1
# On world sources "nuclear" usually means weapons; only clear power-sector wording counts there.
WORLD_NUCLEAR = re.compile(r"nuclear (power|energy|plants?|reactors?|fuel|industry)|\bSMRs?\b|small modular|"
                           r"uranium (supply|mining|enrichment for power)", re.I)


def classify(title, summary="", world=False):
    """Return (category, topics, tags) for a headline and its summary.

    world=True is for geopolitics and development sources: only the headline is read, and nuclear needs
    power-sector wording, so a story on Iran's nuclear programme is not tagged as nuclear energy.
    """
    title, summary = title or "", (summary or "")[:1500]
    if world:
        summary = ""
    scores = {k: TITLE_WEIGHT * len(r.findall(title)) + len(r.findall(summary)) for k, r in TOPIC_RE.items()}
    if world and not WORLD_NUCLEAR.search(title):
        scores["nuclear"] = 0
    topics = [k for k in sorted(scores, key=lambda k: -scores[k]) if scores[k] >= MIN_SCORE]
    text = f"{title} {summary}"
    tags = [k for k, r in TAG_RE.items() if r.search(text)]
    if tags and any(t != "Latin America" for t in tags) and "markets" not in topics:
        topics.append("markets")  # a grid operator is mentioned
    return (topics[0] if topics else "general"), topics, tags
