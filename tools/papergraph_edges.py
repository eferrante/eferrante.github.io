#!/usr/bin/env python3
"""Recalcula las aristas del mapa de publicaciones.

Lee assets/papers-data.js, recalcula edges[] a partir del parecido temático
entre papers (TF-IDF sobre título + venue + abstract, con un empujón si
comparten tema o coautores) y lo vuelve a escribir.

Correlo desde la raíz del repo cada vez que agregues o saques un paper:

    python3 tools/papergraph_edges.py

No usa internet ni dependencias externas.
"""

import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

DATA = os.path.join("assets", "papers-data.js")
PREFIX = "window.PAPER_GRAPH="

STOP = set("""a an the and or of for in on with to from by via using use used we our this that these those is are was were be been
it its as at into than then thus such can could may might will would shall should do does did not no nor but if while
new novel approach approaches method methods model models based learning deep neural network networks propose proposed
present presents presented show shows shown study studies work works paper results result performance task tasks
data dataset datasets large small more most less however also although moreover furthermore finally first second third
both each other others same different several many few one two three between among across within without under over
very well good better best significant significantly state art different towards toward including include included
analysis analyze analyzed evaluation evaluate evaluated evaluating framework strategy strategies technique techniques
problem problems field fields application applications context terms way ways case cases time times number set sets
high low level levels order able allow allows allowing make makes making given give gives provide provides providing
which who whom what when where how why their there here they them he she his her you your i me my
arxiv preprint workshop conference proceedings international journal transactions nature springer ieee acm""".split())

K_NEIGHBOURS = 4
THRESHOLD = 0.14


def load():
    with open(DATA, encoding="utf-8") as fh:
        src = fh.read()
    i = src.index(PREFIX) + len(PREFIX)
    j = src.rindex(";")
    return src[:i], json.loads(src[i:j]), src[j:]


def tokens(paper):
    txt = " ".join(filter(None, [paper["title"], paper["title"], paper["venue"], paper.get("abstract") or ""]))
    txt = txt.lower().replace("x-ray", "xray").replace("x-rays", "xray")
    out = []
    for w in re.findall(r"[a-z][a-z\-]{2,}", txt):
        w = w.strip("-")
        if w in STOP or len(w) < 3:
            continue
        if w.endswith("ies") and len(w) > 5:
            w = w[:-3] + "y"
        elif w.endswith("ses") and len(w) > 5:
            w = w[:-2]
        elif w.endswith("s") and not w.endswith("ss") and len(w) > 4:
            w = w[:-1]
        if w not in STOP:
            out.append(w)
    return out


def surnames(paper):
    s = re.sub(r"\bet al\.?", "", paper["authors"].lower())
    names = set()
    for part in s.split(","):
        part = part.strip().strip("*").strip()
        if not part or part == "...":
            continue
        bits = re.findall(r"[a-záéíóúñü\-']{3,}", part)
        if bits:
            names.add(bits[-1])
    names.discard("ferrante")
    return names


def main():
    if not os.path.exists(DATA):
        sys.exit("No encuentro %s. Pará en la raíz del repo." % DATA)

    head, data, tail = load()
    papers = data["papers"]
    n = len(papers)

    docs = [tokens(p) for p in papers]
    df = Counter()
    for d in docs:
        df.update(set(d))
    idf = {w: math.log(n / (1 + c)) for w, c in df.items()}

    vecs = []
    for d in docs:
        tf = Counter(d)
        v = {w: (1 + math.log(c)) * idf[w] for w, c in tf.items() if df[w] >= 2}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        vecs.append({w: x / norm for w, x in v.items()})

    auths = [surnames(p) for p in papers]

    def cos(a, b):
        if len(a) > len(b):
            a, b = b, a
        return sum(x * b.get(w, 0.0) for w, x in a.items())

    sim = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i + 1, n):
            s = cos(vecs[i], vecs[j])
            if papers[i]["theme"] == papers[j]["theme"]:
                s += 0.10
            shared = len(auths[i] & auths[j])
            if shared:
                s += min(0.09, 0.035 * shared)
            sim[i][j] = sim[j][i] = s

    edges = set()
    for i in range(n):
        order = sorted(range(n), key=lambda j: -sim[i][j])
        kept = 0
        for j in order:
            if j == i:
                continue
            if sim[i][j] < THRESHOLD:
                break
            edges.add((min(i, j), max(i, j)))
            kept += 1
            if kept >= K_NEIGHBOURS:
                break
        if kept == 0:                       # ningún paper queda suelto
            j = order[0] if order[0] != i else order[1]
            edges.add((min(i, j), max(i, j)))

    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb

    for a, b in edges:
        union(a, b)

    by_theme = defaultdict(list)
    for i, p in enumerate(papers):
        by_theme[p["theme"]].append(i)

    added = 0
    for idxs in by_theme.values():          # cada tema, un solo grupo conectado
        comps = defaultdict(list)
        for i in idxs:
            comps[find(i)].append(i)
        while len(comps) > 1:
            groups = list(comps.values())
            best = None
            for gi in range(len(groups)):
                for gj in range(gi + 1, len(groups)):
                    for a in groups[gi]:
                        for b in groups[gj]:
                            if best is None or sim[a][b] > best[0]:
                                best = (sim[a][b], a, b)
            _, a, b = best
            edges.add((min(a, b), max(a, b)))
            union(a, b)
            added += 1
            comps = defaultdict(list)
            for i in idxs:
                comps[find(i)].append(i)

    data["edges"] = [[a, b, round(sim[a][b], 3)] for a, b in sorted(edges)]
    with open(DATA, "w", encoding="utf-8") as fh:
        fh.write(head + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + tail)

    deg = Counter()
    for a, b, _w in data["edges"]:
        deg[a] += 1
        deg[b] += 1
    cross = sum(1 for a, b, _ in data["edges"] if papers[a]["theme"] != papers[b]["theme"])
    print("%d papers, %d aristas (%d de conectividad temática)" % (n, len(data["edges"]), added))
    print("grado: min %d, max %d, medio %.1f" % (min(deg.values()), max(deg.values()), 2 * len(data["edges"]) / n))
    print("aristas entre temas distintos: %d" % cross)
    print("Escrito en %s" % DATA)


if __name__ == "__main__":
    main()
