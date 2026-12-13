#!/usr/bin/env python3
"""Build the public CMC news snapshot used by the workspace news page.

The script fetches public RSS feeds, filters for CMC / biologics manufacturing
relevance, classifies topics and signals, and writes:

    news.json              latest snapshot fetched by the browser
    js/news-fallback.js    the same snapshot as an ES module fallback

It uses only the Python standard library so it can run in a scheduled GitHub
Action without a dependency install. News is public data: it is not encrypted
and must never contain candidate records or private workspace data.
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT_JSON = ROOT / "news.json"
OUT_JS = ROOT / "js" / "news-fallback.js"
WINDOW_DAYS = 60
MAX_ITEMS = 80

FEEDS = [
    {"name": "BioPharma Dive", "url": "https://www.biopharmadive.com/feeds/news/", "lang": "en"},
    {"name": "Pharmaceutical Technology", "url": "https://www.pharmaceutical-technology.com/feed/", "lang": "en"},
    {"name": "PharmTech", "url": "https://www.pharmtech.com/rss", "lang": "en"},
    {"name": "BioPharm International", "url": "https://www.biopharminternational.com/rss", "lang": "en"},
    {"name": "Manufacturing Chemist", "url": "https://www.manufacturingchemist.com/rss", "lang": "en"},
    {"name": "Labiotech", "url": "https://www.labiotech.eu/feed/", "lang": "en"},
    {"name": "Cleanroom Technology", "url": "https://www.cleanroomtechnology.com/rss", "lang": "en", "require_pharma": True},
    {"name": "Pharmaceutical Business Review", "url": "https://www.pharmaceutical-business-review.com/feed/", "lang": "en", "require_pharma": True},
    {"name": "DDW", "url": "https://www.ddw-online.com/feed/", "lang": "en", "require_pharma": True},
    {"name": "Pharmaceutical Commerce", "url": "https://www.pharmaceuticalcommerce.com/rss", "lang": "en"},
    {"name": "STAT", "url": "https://www.statnews.com/feed/", "lang": "en", "require_pharma": True},
    {"name": "MedTech Dive", "url": "https://www.medtechdive.com/feeds/news/", "lang": "en", "require_pharma": True},
]

# Google News can be unavailable from some networks; failures are non-fatal.
GOOGLE_QUERIES = [
    ("Google News · CMC", "CMC biologics manufacturing"),
    ("Google News · 多肽", "peptide manufacturing GLP-1 CMC"),
    ("Google News · ADC", "ADC CDMO manufacturing"),
    ("Google News · 生物药", "biologics drug substance manufacturing"),
]

CMC_TERMS = [
    "cmc", "chemistry, manufacturing", "chemistry manufacturing", "drug substance",
    "drug product", "fill-finish", "fill finish", "biologics manufacturing",
    "biopharmaceutical manufacturing", "manufacturing", "process development",
    "scale-up", "scale up", "tech transfer", "technology transfer", "gmp",
    "quality control", "formulation", "cdmo", "contract manufacturing",
    "contract development", "manufacturing capacity", "production capacity",
    "capacity expansion", "manufacturing plant", "production plant",
    "manufacturing facility", "production facility", "inspection", "batch release",
    "purification", "downstream", "upstream", "lyophilization", "sterile manufacturing",
    "aseptic processing", "analytical development", "bioprocess",
]

PHARMA_TERMS = [
    "pharma", "biotech", "drug", "biologic", "peptide", "antibody", "adc",
    "vaccine", "therapy", "therapeutic", "medicine", "clinical", "fda", "ema",
    "cdmo", "gmp", "bioprocess",
]

TOPIC_RULES = {
    "多肽": ["peptide", "glp-1", "glp1", "semaglutide", "tirzepatide", "oligopeptide", "polyPeptide"],
    "抗体": ["antibody", "monoclonal", "mab", "bispecific", "biologic"],
    "ADC": ["adc", "antibody-drug conjugate", "antibody drug conjugate", "payload", "linker", "conjugate"],
    "CDMO": ["cdmo", "contract manufacturing", "contract development", "outsourcing"],
    "产能": ["capacity", "expansion", "plant", "facility", "manufacturing site", "fill-finish", "scale-up", "scale up", "new site", "investment"],
    "监管": ["fda", "ema", "regulatory", "approval", "inspection", "gmp", "bla", "ind", "compliance", "warning letter", "form 483"],
    "质量": ["quality", "deviation", "recall", "contamination", "sterility", "out-of-spec", "capa"],
    "工艺": ["process development", "tech transfer", "technology transfer", "purification", "downstream", "upstream", "analytical", "formulation", "lyophilization", "cell culture"],
    "人事": ["appoint", "appointed", "ceo", "cto", "chief", "executive", "leadership", "hire", "joins", "names new"],
    "交易": ["acquisition", "merger", "acquire", "deal", "partnership", "collaboration", "license", "investment", "funding"],
}

COMPANY_TERMS = [
    "Roche", "Novartis", "AstraZeneca", "Eli Lilly", "Lilly", "Novo Nordisk",
    "Amgen", "Merck", "Lonza", "Bachem", "Samsung Biologics", "Seagen",
    "Daiichi Sankyo", "Pfizer", "GSK", "Takeda", "WuXi", "BeiGene",
    "Innovent", "Hengrui", "Henlius", "Junshi", "Akeso", "RemeGen", "CSPC",
    "Kelun", "Celltrion", "Sandoz", "Teva", "Thermo Fisher", "Danaher",
    "Cytiva", "Sartorius", "Millipore", "Catalent", "Recipharm", "Vetter",
]

HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")


def fetch(url: str, timeout: int = 20) -> str:
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "CMC-VP-News-Monitor/1.0 (+https://github.com/Remsey-Zhao/cmc-vp-workspace)",
            "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        },
    )
    contexts = [ssl.create_default_context(), ssl._create_unverified_context()]
    last_error: Exception | None = None
    for context in contexts:
        try:
            with urllib.request.urlopen(request, timeout=timeout, context=context) as response:
                return response.read().decode("utf-8", errors="replace")
        except ssl.SSLError as error:
            last_error = error
            continue
        except urllib.error.URLError as error:
            reason = error.reason
            if isinstance(reason, ssl.SSLError) or "CERTIFICATE_VERIFY_FAILED" in str(reason):
                last_error = error
                continue
            raise
        except Exception as error:  # noqa: BLE001 - feed failures are non-fatal
            raise error
    raise last_error or RuntimeError("fetch failed")


def has_term(text: str, term: str) -> bool:
    term = term.lower().strip()
    if not term:
        return False
    pattern = rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])"
    return re.search(pattern, text) is not None


def has_any(text: str, terms: list[str]) -> bool:
    return any(has_term(text, term) for term in terms)


def clean(value: str) -> str:
    value = html.unescape(value or "")
    value = re.sub(r"^<!\[CDATA\[|\]\]>$", "", value.strip())
    value = HTML_TAG_RE.sub(" ", value)
    value = html.unescape(value)
    return WHITESPACE_RE.sub(" ", value).strip()


def parse_date(value: str) -> datetime | None:
    value = clean(value)
    if not value:
        return None
    try:
        parsed = parsedate_to_datetime(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except (TypeError, ValueError, OverflowError):
        pass
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc)
    except ValueError:
        return None


def tag(block: str, names: list[str]) -> str:
    for name in names:
        match = re.search(rf"<{name}(?:\\s[^>]*)?>(.*?)</{name}>", block, re.S | re.I)
        if match:
            return clean(match.group(1))
    return ""


def link(block: str) -> str:
    rss = re.search(r"<link>(.*?)</link>", block, re.S | re.I)
    if rss:
        return clean(rss.group(1))
    atom = re.search(r"<link[^>]+href=[\"']([^\"']+)[\"']", block, re.S | re.I)
    return clean(atom.group(1)) if atom else ""


def parse_feed(text: str, source: str, lang: str, require_pharma: bool) -> list[dict]:
    items = []
    blocks = re.findall(r"<item>(.*?)</item>", text, re.S | re.I)
    if not blocks:
        blocks = re.findall(r"<entry>(.*?)</entry>", text, re.S | re.I)
    now = datetime.now(timezone.utc)
    for block in blocks:
        title = tag(block, ["title"])
        url = link(block)
        if not title or not url:
            continue
        summary = tag(block, ["description", "summary", "content:encoded", "content"])
        published = parse_date(tag(block, ["pubDate", "published", "updated", "dc:date"]))
        if not published or (now - published).days > WINDOW_DAYS:
            continue
        haystack = f"{title} {summary}".lower()
        if not has_any(haystack, CMC_TERMS):
            continue
        if require_pharma and not has_any(haystack, PHARMA_TERMS):
            continue
        items.append({
            "title": title,
            "url": url,
            "summary": summary,
            "source": source,
            "publishedAt": published.isoformat(timespec="seconds"),
            "language": lang,
            "_haystack": haystack,
        })
    return items


def classify(item: dict) -> dict:
    haystack = item.pop("_haystack")
    topics = [topic for topic, terms in TOPIC_RULES.items() if has_any(haystack, terms)]
    if not topics:
        topics = ["综合"]
    signal = "动态"
    signal_rules = [
        ("扩产", ["capacity", "expansion", "plant", "facility", "manufacturing site", "investment", "scale-up", "scale up"]),
        ("质量", ["recall", "warning letter", "deviation", "contamination", "sterility", "out-of-spec"]),
        ("监管", ["fda", "ema", "approval", "inspection", "gmp", "bla", "ind", "regulatory"]),
        ("交易", ["acquisition", "merger", "acquire", "deal", "license"]),
        ("合作", ["partnership", "collaboration", "agreement"]),
        ("人事", ["appoint", "ceo", "cto", "chief", "joins", "names new"]),
        ("融资", ["funding", "raises", "series", "investment"]),
    ]
    for name, terms in signal_rules:
        if has_any(haystack, terms):
            signal = name
            break

    if any(term in haystack for term in ["china", "chinese", "beijing", "shanghai", "suzhou", "wuxi", "hangzhou"]):
        region = "中国"
    elif any(term in haystack for term in ["japan", "korea", "singapore", "india", "asia"]):
        region = "亚太"
    elif any(term in haystack for term in ["europe", "eu ", "germany", "uk ", "united kingdom", "switzerland", "ireland", "france", "italy", "spain", "denmark"]):
        region = "欧洲"
    elif any(term in haystack for term in ["u.s.", "us ", "united states", "fda", "boston", "new jersey", "california", "north carolina", "maryland"]):
        region = "美国"
    else:
        region = "全球"

    companies = []
    for company in COMPANY_TERMS:
        if has_term(haystack, company.lower()) and company not in companies:
            companies.append(company)

    impact = 3
    if signal in {"扩产", "监管", "质量", "交易"}:
        impact += 1
    if "多肽" in topics or "ADC" in topics or "CDMO" in topics:
        impact += 1
    impact = min(5, impact)

    if "多肽" in topics:
        insight = "GLP-1/多肽商业化放量正在推高多肽工艺、纯化、GMP 与分析人才需求。"
    elif "ADC" in topics:
        insight = "ADC 偶联、linker/载荷与 CDMO 产能投资，会带动偶联工艺、分析和项目管理岗位。"
    elif "CDMO" in topics:
        insight = "CDMO 产能与客户结构变化，是判断外包转移、组织扩张和人才流动的重要信号。"
    elif "监管" in topics or signal in {"监管", "质量"}:
        insight = "CMC 变更、检查与申报要求趋严，BLA/PAI、质量体系和注册 CMC 经验溢价。"
    elif "产能" in topics or signal == "扩产":
        insight = "商业化产能、技术转移与 MSAT 需求上行，制造运营高管更受关注。"
    elif "人事" in topics:
        insight = "高管与 CMC 一号位变动可能带来团队重组和人才流动窗口。"
    elif "交易" in topics:
        insight = "并购/合作会改变管线与生产网络，带来组织整合和人才再配置。"
    else:
        insight = "需结合公司管线、产能与组织证据验证；单条新闻不构成结论。"

    digest = hashlib.sha1(f"{item['title']}|{item['url']}".encode("utf-8")).hexdigest()[:12]
    return {
        "id": digest,
        "title": item["title"],
        "url": item["url"],
        "summary": (item["summary"] or item["title"])[:360],
        "source": item["source"],
        "publishedAt": item["publishedAt"],
        "language": item["language"],
        "topics": topics,
        "signal": signal,
        "region": region,
        "companies": companies[:5],
        "impact": impact,
        "whyItMatters": insight,
    }


def main() -> int:
    sources = []
    raw_items: list[dict] = []
    for feed in FEEDS:
        try:
            text = fetch(feed["url"])
            parsed = parse_feed(text, feed["name"], feed["lang"], feed.get("require_pharma", False))
            raw_items.extend(parsed)
            sources.append({"name": feed["name"], "url": feed["url"], "count": len(parsed), "status": "ok"})
            print(f"OK   {feed['name']}: {len(parsed)}")
        except Exception as error:  # noqa: BLE001
            sources.append({"name": feed["name"], "url": feed["url"], "count": 0, "status": "error", "error": str(error)[:160]})
            print(f"WARN {feed['name']}: {error}", file=sys.stderr)

    for name, query in GOOGLE_QUERIES:
        url = "https://news.google.com/rss/search?" + urllib.parse.urlencode({
            "q": query, "hl": "en-US", "gl": "US", "ceid": "US:en",
        })
        try:
            text = fetch(url, timeout=12)
            parsed = parse_feed(text, name, "en", False)
            raw_items.extend(parsed)
            sources.append({"name": name, "url": url, "count": len(parsed), "status": "ok"})
            print(f"OK   {name}: {len(parsed)}")
        except Exception as error:  # noqa: BLE001
            sources.append({"name": name, "url": url, "count": 0, "status": "skipped", "error": str(error)[:160]})
            print(f"SKIP {name}: {error}", file=sys.stderr)

    deduped = {}
    for item in raw_items:
        key = re.sub(r"\W+", "", item["title"].lower())[:90] + "|" + item["url"].split("?")[0]
        if key not in deduped:
            deduped[key] = item
    items = [classify(item) for item in deduped.values()]
    items.sort(key=lambda item: item["publishedAt"], reverse=True)
    items = items[:MAX_ITEMS]

    snapshot = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "windowDays": WINDOW_DAYS,
        "monitor": {
            "schedule": "每 30 分钟",
            "description": "公开 RSS 新闻源定时抓取；不抓取付费墙内容，不构成投资建议。",
        },
        "sources": sources,
        "counts": {
            "items": len(items),
            "sourcesOk": sum(1 for source in sources if source["status"] == "ok"),
            "sourcesTotal": len(sources),
        },
        "items": items,
    }
    OUT_JSON.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "/* Generated by news-updater.py. Public news snapshot; no workspace data. */\n"
        "export const newsFallback = " + json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT_JSON} and {OUT_JS}: {len(items)} items from {snapshot['counts']['sourcesOk']} sources")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
