#!/usr/bin/env python3
"""Read-only public SEO checks; no Search Console credentials or rank claims.
Run: python3 scripts/public-seo-audit.py --prefix /tr/alternatives --limit 12
"""
import argparse
import concurrent.futures
import json
import random
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin

ORIGIN = "https://www.crelavo.com"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "x": "http://www.w3.org/1999/xhtml"}

def norm(url):
    return url.rstrip("/") if url else ""

def fetch(url):
    result = subprocess.run(["curl", "-LsS", "--max-time", "25", "-A",
                             "CrelavoPublicAudit/1.0", "-w", "\\n%{http_code} %{url_effective}", url],
                            capture_output=True, text=True, check=True)
    body, status = result.stdout.rsplit("\n", 1)
    code, final = status.split(" ", 1)
    return int(code), final, body

def sitemap(path):
    code, _, body = fetch(ORIGIN + path)
    if code != 200:
        raise RuntimeError(f"sitemap returned {code}: {path}")
    entries = {}
    for item in ET.fromstring(body).findall("s:url", NS):
        url = item.findtext("s:loc", namespaces=NS)
        if not url or url in entries:
            raise RuntimeError(f"missing or duplicate sitemap URL: {url}")
        if urlsplit(url).netloc != urlsplit(ORIGIN).netloc or urlsplit(url).query or urlsplit(url).fragment:
            raise RuntimeError(f"noncanonical sitemap URL: {url}")
        entries[url] = {a.get("hreflang"): a.get("href") for a in item.findall("x:link", NS)}
    if not entries:
        raise RuntimeError("empty sitemap")
    return entries

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.alternates = {}
        self.robots = []
        self.lang = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang", "")
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href", ""))
        if tag == "link" and a.get("rel") == "alternate" and a.get("hreflang"):
            self.alternates[a["hreflang"]] = a.get("href", "")
        if tag == "meta" and a.get("name", "").lower() in ("robots", "googlebot"):
            self.robots.append(a.get("content", "").lower())

def inspect(url, expected):
    issues = []
    try:
        code, final, body = fetch(url)
        if code != 200:
            return {"url": url, "issues": [f"HTTP {code}"]}
        parser = Page()
        parser.feed(body)
        if norm(url) != norm(final):
            issues.append("redirected sitemap URL")
        if len(parser.canonicals) != 1 or norm(urljoin(url, parser.canonicals[0])) != norm(url):
            issues.append("missing, duplicate or different canonical")
        if any("noindex" in r for r in parser.robots):
            issues.append("noindex")
        if expected and {k:norm(urljoin(url,v)) for k,v in parser.alternates.items()} != {k:norm(v) for k,v in expected.items()}:
            issues.append("HTML/sitemap hreflang mismatch")
        if not parser.lang:
            issues.append("missing document language")
    except Exception as error:
        issues.append(str(error))
    return {"url": url, "issues": issues}

def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--prefix", action="append", default=[])
    a.add_argument("--limit", type=int, choices=range(1, 201), default=48, metavar="1-200")
    a.add_argument("--seed", type=int, default=276)
    args = a.parse_args()
    main = sitemap("/sitemap.xml")
    growth = sitemap("/sitemap-growth.xml")
    structural = []
    for url, alts in main.items():
        if alts and url not in alts.values():
            structural.append(f"missing self alternate: {url}")
        for target in alts.values():
            if target not in main or main[target] != alts:
                structural.append(f"missing or nonreciprocal alternate: {url} -> {target}")
    for url, alts in growth.items():
        if url not in main or main[url] != alts:
            structural.append(f"growth sitemap mismatch: {url}")
    urls = sorted(u for u in main if not args.prefix or any(urlsplit(u).path.startswith(p) for p in args.prefix))
    if not urls:
        raise RuntimeError("no sitemap URLs match")
    rng = random.Random(args.seed)
    selected = rng.sample(urls, min(len(urls), args.limit))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        pages = list(pool.map(lambda u: inspect(u, main[u]), selected))
    report = {"main_urls":len(main), "growth_urls":len(growth), "structural_issues":structural,
              "sample_size":len(pages), "sample_failures":[p for p in pages if p["issues"]],
              "index_status":"not measured","rank_status":"not measured","geo_citations":"not measured"}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 1 if structural or report["sample_failures"] else 0

if __name__ == "__main__":
    sys.exit(main())
