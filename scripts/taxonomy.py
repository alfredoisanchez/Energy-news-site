"""Gridbase taxonomy: topics, market tags and region tags, shared by the news and podcast fetchers.

Every story or episode gets:
  category  the main topic (one key of TOPICS, or "general")
  topics    every topic it mentions, strongest first (used for topic filters)
  tags      grid operators / markets (ERCOT, PJM, ...) and regions (Latin America) it mentions

Matching is by keywords, so it is fast and free; a headline counts three times as much as its summary.
Keep the keys in step with CATEGORIES and TAGS in assets/js/data.js.
"""
import re

# Order matters only for ties: earlier topics win.
TOPICS = {
    # Grid operators (ERCOT, PJM, ...) are matched by TAGS below, in capitals only, and add "markets".
    "markets": r"\bRTOs?\b|wholesale|capacity (market|auction|prices?)|power prices?|electricity prices?|"
               r"energy prices?|ancillary|grid operators?|reliability|blackouts?|outages?|peak demand|"
               r"load forecast|energy markets?|power markets?|electricity markets?|utility bills?|rates? case",
    "storage": r"batter(y|ies)|energy storage|\bstorage\b|\bbess\b|long[- ]duration|\bldes\b|pumped hydro|"
               r"virtual power plants?|\bvpps?\b",
    "renewables": r"\bsolar\b|photovoltaic|\bpv\b|perovskite|\bwind\b|turbines?\b|offshore wind|geothermal|"
                  r"hydropower|\bhydro\b|renewables?|clean energy|clean power",
    "nuclear": r"nuclear|reactors?\b|\bsmrs?\b|uranium|fusion|fission",
    "fossil": r"\boil\b|natural gas|\bgas\b|\blng\b|crude|opec|petroleum|pipelines?|drilling|refiner|shale|"
              r"brent|\bwti\b|\bcoal\b",
    "datacenters": r"data ?cent(er|re)s?|hyperscalers?|\bai\b|artificial intelligence|load growth|"
                   r"(electricity|power) demand|demand growth|large loads?",
    "transmission": r"transmission|interconnection|power lines?|substations?|transformers?|\bhvdc\b|"
                    r"reconductor|grid infrastructure|distribution (grid|system|network)",
    "minerals": r"lithium|cobalt|nickel|graphite|copper|rare earths?|critical minerals?|supply chains?|"
                r"mining|polysilicon|minerals?",
    "ev": r"electric vehicles?|\bevs?\b|charging|chargers?|\btesla\b|e-bikes?|electric (cars?|trucks?|bus(es)?)",
    "policy": r"\bferc\b|\bdoe\b|\bepa\b|congress|senate|regulat|policy|policies|legislat|\btariffs?\b|"
              r"tax credits?|\bira\b|court|lawsuit|government|minister|\bbill\b|\blaw\b|cop\d+|permitting|"
              r"executive order|white house",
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


def classify(title, summary=""):
    """Return (category, topics, tags) for a headline and its summary."""
    title, summary = title or "", summary or ""
    scores = {k: 3 * len(r.findall(title)) + len(r.findall(summary)) for k, r in TOPIC_RE.items()}
    topics = [k for k in sorted(scores, key=lambda k: -scores[k]) if scores[k] > 0]
    text = f"{title} {summary}"
    tags = [k for k, r in TAG_RE.items() if r.search(text)]
    if tags and any(t != "Latin America" for t in tags) and "markets" not in topics:
        topics.append("markets")  # a grid operator is mentioned
    return (topics[0] if topics else "general"), topics, tags
