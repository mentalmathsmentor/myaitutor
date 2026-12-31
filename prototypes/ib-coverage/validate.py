#!/usr/bin/env python3
"""Validate the MAIT curriculum-framework sample files. Python 3 standard library only.

Usage (from this folder):
    python3 validate.py                 # schema + semantic + crosswalk checks
    python3 validate.py --corpus ../../corpus/syllabus.json   # also check corpus join keys
    python3 validate.py --html index.html                     # also check inline copies match
    python3 validate.py --selftest      # prove the checks catch broken data

Exit code 0 = all good, 1 = errors.
"""
import argparse
import copy
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# Canon §3: the five exact subject strings in vector_chunks.subject.
CANON_SUBJECTS = {
    "Stage 4 Mathematics", "Stage 5 Mathematics", "Mathematics Advanced",
    "Mathematics Standard 2", "Mathematics Standard 1",
}
# ingest_to_pgvector.py normalises these corpus JSON subject names.
CORPUS_SUBJECT_ALIASES = {"Stage 4": "Stage 4 Mathematics", "Stage 5": "Stage 5 Mathematics"}
# Non-content corpus "topics" (canon: excluded from selectable topic lists).
CORPUS_NON_CONTENT = {"Common Grade Scale", "Course performance descriptors", "Assessment of Life Skills outcomes"}

CODE_PATTERNS = {
    "nesa-outcome": re.compile(r"^(MA[45]-[A-Z]{3}-[CP]-\d{2}|MAV-1[12]-\d{2}|ME1-1[12]-\d{2}|MST-11-\d{2}|MST-12-S[12]-\d{2})$"),
    "ib-dp-2029-topic": re.compile(r"^[A-E]$"),
    "ib-dp-2029-subtopic": re.compile(r"^[A-E][1-9]$"),
}
REF_RE = re.compile(r"^([a-z][a-z0-9\-]*):([a-z0-9][a-z0-9.\-]*)$")


# --------------------------------------------------------------------------- mini JSON Schema
class MiniSchema:
    """Hand-rolled subset of JSON Schema 2020-12: $ref (local), type, required, properties,
    additionalProperties, enum, pattern, minLength, maxLength, minimum, maximum, items,
    minItems, uniqueItems."""

    TYPES = {
        "object": dict, "array": list, "string": str, "boolean": bool, "null": type(None),
    }

    def __init__(self, root):
        self.root = root

    def resolve(self, ref):
        if not ref.startswith("#/"):
            raise ValueError("only local refs supported: " + ref)
        node = self.root
        for part in ref[2:].split("/"):
            node = node[part]
        return node

    def _type_ok(self, value, t):
        if t == "integer":
            return isinstance(value, int) and not isinstance(value, bool)
        if t == "number":
            return isinstance(value, (int, float)) and not isinstance(value, bool)
        return isinstance(value, self.TYPES[t])

    def validate(self, value, schema=None, path="$"):
        errors = []
        schema = self.root if schema is None else schema
        if "$ref" in schema:
            return self.validate(value, self.resolve(schema["$ref"]), path)
        if "type" in schema:
            types = schema["type"] if isinstance(schema["type"], list) else [schema["type"]]
            if not any(self._type_ok(value, t) for t in types):
                return [f"{path}: expected {'/'.join(types)}, got {type(value).__name__}"]
        if "enum" in schema and value not in schema["enum"]:
            errors.append(f"{path}: {value!r} not in {schema['enum']}")
        if isinstance(value, str):
            if "pattern" in schema and not re.search(schema["pattern"], value):
                errors.append(f"{path}: {value!r} does not match /{schema['pattern']}/")
            if "minLength" in schema and len(value) < schema["minLength"]:
                errors.append(f"{path}: shorter than {schema['minLength']}")
            if "maxLength" in schema and len(value) > schema["maxLength"]:
                errors.append(f"{path}: longer than {schema['maxLength']} chars ({len(value)})")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            if "minimum" in schema and value < schema["minimum"]:
                errors.append(f"{path}: {value} < minimum {schema['minimum']}")
            if "maximum" in schema and value > schema["maximum"]:
                errors.append(f"{path}: {value} > maximum {schema['maximum']}")
        if isinstance(value, list):
            if "minItems" in schema and len(value) < schema["minItems"]:
                errors.append(f"{path}: needs at least {schema['minItems']} items")
            if schema.get("uniqueItems"):
                seen = [json.dumps(v, sort_keys=True) for v in value]
                if len(seen) != len(set(seen)):
                    errors.append(f"{path}: items must be unique")
            if "items" in schema:
                for i, item in enumerate(value):
                    errors += self.validate(item, schema["items"], f"{path}[{i}]")
        if isinstance(value, dict):
            for key in schema.get("required", []):
                if key not in value:
                    errors.append(f"{path}: missing required '{key}'")
            props = schema.get("properties", {})
            extra = schema.get("additionalProperties", True)
            for key, sub in value.items():
                if key in props:
                    errors += self.validate(sub, props[key], f"{path}.{key}")
                elif extra is False:
                    errors.append(f"{path}: unexpected property '{key}'")
                elif isinstance(extra, dict):
                    errors += self.validate(sub, extra, f"{path}.{key}")
        return errors


# --------------------------------------------------------------------------- helpers
def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def walk_nodes(nodes, parent=None):
    for n in nodes:
        yield n, parent
        yield from walk_nodes(n.get("children", []), n)


def index_framework(fw):
    """Return {node_id: (node, course)} for every topic/subtopic in a framework file."""
    idx = {}
    for c in fw["courses"]:
        for n, _ in walk_nodes(c["topics"]):
            idx[n["id"]] = (n, c)
    return idx


# --------------------------------------------------------------------------- semantic checks
def check_framework(fw, label):
    errs, notes = [], []
    f = fw["framework"]
    grading = {g["id"] for g in f["grading_schemes"]}
    editions = {e["id"] for e in f["source_editions"]}
    seen = {}

    for c in fw["courses"]:
        cp = f"{label}:{c['id']}"
        for key in [c["id"]]:
            if key in seen:
                errs.append(f"{cp}: duplicate id '{key}' (also {seen[key]})")
            seen[key] = cp
        if c["grading_scheme"] not in grading:
            errs.append(f"{cp}: grading_scheme '{c['grading_scheme']}' not defined in framework")
        if c["source_edition"] not in editions:
            errs.append(f"{cp}: source_edition '{c['source_edition']}' not defined in framework")

        # Canon guardrails (§3 corpus strings, §8 never show what isn't in the corpus)
        if c["in_corpus"]:
            if c["corpus_subject"] not in CANON_SUBJECTS:
                errs.append(f"{cp}: corpus_subject {c['corpus_subject']!r} is not one of the canon subject strings")
        else:
            if c["ui_visible"]:
                errs.append(f"{cp}: ui_visible must be false while in_corpus is false (canon §8)")
            if c["corpus_subject"] is not None:
                errs.append(f"{cp}: corpus_subject must be null while in_corpus is false")

        offered = set(c["levels_offered"])
        topic_hours = {}
        for n, parent in walk_nodes(c["topics"]):
            np_ = f"{cp}/{n['id']}"
            if n["id"] in seen:
                errs.append(f"{np_}: duplicate id (also {seen[n['id']]})")
            seen[n["id"]] = np_
            if not n["id"].startswith(c["id"] + "."):
                errs.append(f"{np_}: node id should start with course id '{c['id']}.'")
            expected_kind = "topic" if parent is None else "subtopic"
            if n["kind"] != expected_kind:
                errs.append(f"{np_}: kind should be '{expected_kind}'")
            lv = set(n["levels"])
            if not lv:
                errs.append(f"{np_}: levels must not be empty")
            if not lv <= offered:
                errs.append(f"{np_}: levels {sorted(lv - offered)} not offered by course")
            if parent is not None and not lv <= set(parent["levels"]):
                errs.append(f"{np_}: levels {sorted(lv)} wider than parent {parent['levels']}")
            if c["in_corpus"] and parent is None and not n["corpus_topic"]:
                errs.append(f"{np_}: in-corpus course topics need a corpus_topic join key")
            if not c["in_corpus"] and n["corpus_topic"] is not None:
                errs.append(f"{np_}: corpus_topic must be null while course is not in corpus")
            if n["title"].rstrip().endswith("."):
                errs.append(f"{np_}: titles are labels, not sentences (drop the full stop)")
            for code in n["codes"]:
                if code["code"] == "TBC" and code["verified"]:
                    errs.append(f"{np_}: a 'TBC' code cannot be verified")
                pat = CODE_PATTERNS.get(code["scheme"])
                if pat and code["code"] != "TBC" and not pat.match(code["code"]):
                    errs.append(f"{np_}: code {code['code']!r} doesn't fit scheme {code['scheme']}")
            if parent is None and n.get("hours"):
                for k, v in n["hours"].items():
                    if k not in offered:
                        errs.append(f"{np_}: hours given for level '{k}' the course doesn't offer")
                    topic_hours[k] = topic_hours.get(k, 0) + v

        # teaching hours: topics can't exceed the course; report the remainder (e.g. IA time)
        if c.get("hours") and topic_hours:
            for lvl, total in c["hours"].items():
                got = topic_hours.get(lvl, 0)
                if got > total:
                    errs.append(f"{cp}: topic hours at {lvl} ({got}) exceed course hours ({total})")
                else:
                    notes.append(f"{cp} {lvl}: topics {got}h + {total - got}h other (IA/toolkit) = {total}h")

        # assessment weights sum to 100 per level when weights are given
        comp_ids = set()
        for comp in c["assessment_components"]:
            if comp["id"] in comp_ids:
                errs.append(f"{cp}: duplicate assessment component '{comp['id']}'")
            comp_ids.add(comp["id"])
            for lvl in comp["levels"] or []:
                if lvl not in offered:
                    errs.append(f"{cp}/{comp['id']}: level '{lvl}' not offered by course")
            if comp.get("criteria") and comp.get("marks"):
                cmax = sum(cr["max"] for cr in comp["criteria"])
                for lvl, m in comp["marks"].items():
                    if m != cmax:
                        errs.append(f"{cp}/{comp['id']}: criteria total {cmax} != marks {m} at {lvl}")
        for lvl in offered:
            comps = [x for x in c["assessment_components"] if x["levels"] and lvl in x["levels"]]
            weights = [(x.get("weight_pct") or {}).get(lvl) for x in comps]
            if comps and all(w is not None for w in weights):
                if abs(sum(weights) - 100) > 1e-9:
                    errs.append(f"{cp}: assessment weights at {lvl} sum to {sum(weights)}, not 100")
    return errs, notes


def check_corpus(fw, label, corpus):
    errs, notes = [], []
    topics_by_subject = {}
    for key, block in corpus.items():
        subj = CORPUS_SUBJECT_ALIASES.get(block.get("Subject", key), block.get("Subject", key))
        names = set()
        for m in block.get("Modules", []):
            for t in m.get("Topics", []):
                if t["Topic"] not in CORPUS_NON_CONTENT:
                    names.add(t["Topic"])
        topics_by_subject[subj] = names
    for c in fw["courses"]:
        if not c["in_corpus"]:
            continue
        have = topics_by_subject.get(c["corpus_subject"])
        if have is None:
            errs.append(f"{label}:{c['id']}: corpus has no subject {c['corpus_subject']!r}")
            continue
        used = set()
        for n, _ in walk_nodes(c["topics"]):
            t = n["corpus_topic"]
            if t is None:
                continue
            used.add(t)
            if t not in have:
                errs.append(f"{label}:{n['id']}: corpus_topic {t!r} not found under {c['corpus_subject']!r}")
        missing = sorted(have - used)
        notes.append(f"{label}:{c['id']}: {len(used)}/{len(have)} corpus topics mapped" +
                     (f" (unmapped: {', '.join(missing)})" if missing else ""))
    return errs, notes


def check_crosswalk(cw, frameworks):
    errs, notes = [], []
    idx = {fid: index_framework(fw) for fid, fw in frameworks.items()}
    for fid in cw["frameworks"]:
        if fid not in frameworks:
            errs.append(f"crosswalk: framework '{fid}' has no data file loaded")

    def resolve(ref, where):
        m = REF_RE.match(ref)
        if not m:
            errs.append(f"{where}: bad reference {ref!r}")
            return None
        fid, nid = m.groups()
        if fid not in idx:
            errs.append(f"{where}: unknown framework '{fid}' in {ref!r}")
            return None
        if nid not in idx[fid]:
            errs.append(f"{where}: {ref!r} does not resolve to a topic/subtopic")
            return None
        return fid, idx[fid][nid]

    ids, pairs = set(), set()
    strong_targets = set()
    linked = {fid: set() for fid in idx}
    for link in cw["links"]:
        where = f"crosswalk {link['id']}"
        if link["id"] in ids:
            errs.append(f"{where}: duplicate link id")
        ids.add(link["id"])
        pair = (link["from"], link["to"])
        if pair in pairs:
            errs.append(f"{where}: duplicate pair {pair}")
        pairs.add(pair)
        a = resolve(link["from"], where)
        b = resolve(link["to"], where)
        if not a or not b:
            continue
        if a[0] == b[0]:
            errs.append(f"{where}: a crosswalk link must join two different frameworks")
        (tnode, tcourse) = b[1]
        if "to_levels" in link:
            tl = set(link["to_levels"])
            if not tl <= set(tnode["levels"]):
                errs.append(f"{where}: to_levels {sorted(tl)} not taught at target node {tnode['levels']}")
        linked[a[0]].add(a[1][0]["id"])
        linked[b[0]].add(tnode["id"])
        if link["strength"] == "strong":
            strong_targets.update([link["from"], link["to"]])
    for gap in cw.get("known_gaps", []):
        r = resolve(gap["node"], "crosswalk known_gaps")
        if r and gap["node"] in strong_targets:
            errs.append(f"crosswalk known_gaps: {gap['node']} is listed as a gap but has a strong link")
    if not cw["generated_by"].startswith("AI draft"):
        notes.append("crosswalk: generated_by no longer says 'AI draft' — make sure a teacher has reviewed it")

    # coverage summary per course (topic counts a node as covered if it or any child is linked)
    for fid, fw in frameworks.items():
        for c in fw["courses"]:
            total = covered = 0
            for t in c["topics"]:
                units = t.get("children") or [t]
                for u in units:
                    total += 1
                    if u["id"] in linked[fid] or t["id"] in linked[fid]:
                        covered += 1
            notes.append(f"coverage {fid}:{c['id']}: {covered}/{total} units have at least one crosswalk link")
    return errs, notes


def check_inline(html_path, files):
    errs = []
    with open(html_path, encoding="utf-8") as f:
        html = f.read()
    for key, data in files.items():
        m = re.search(r'<script type="application/json" id="data-%s">(.*?)</script>' % re.escape(key), html, re.S)
        if not m:
            errs.append(f"{html_path}: missing inline block data-{key}")
            continue
        if json.loads(m.group(1)) != data:
            errs.append(f"{html_path}: inline data-{key} is out of date — run python3 embed_data.py")
    return errs


# --------------------------------------------------------------------------- driver
def run(schema, nesa, ib, cw, corpus=None, html=None, quiet=False):
    errors, notes = [], []
    ms = MiniSchema(schema)
    for label, doc in [("nesa-maths-sample.json", nesa), ("ib-maths-sample.json", ib)]:
        errors += [f"{label} {e}" for e in ms.validate(doc)]
    errors += [f"crosswalk.json {e}" for e in ms.validate(cw, schema["$defs"]["crosswalk"])]
    if errors:  # structural errors make the semantic pass noisy; stop here
        return errors, notes
    frameworks = {}
    for doc in (nesa, ib):
        fid = doc["framework"]["id"]
        if fid in frameworks:
            errors.append(f"two files claim framework id '{fid}'")
        frameworks[fid] = doc
        e, n = check_framework(doc, fid)
        errors += e
        notes += n
        if corpus is not None:
            e, n = check_corpus(doc, fid, corpus)
            errors += e
            notes += n
    e, n = check_crosswalk(cw, frameworks)
    errors += e
    notes += n
    if html:
        errors += check_inline(html, {"nesa": nesa, "ib": ib, "crosswalk": cw})
    return errors, notes


def selftest(schema, nesa, ib, cw):
    """Each mutation must produce at least one error containing the expected fragment."""
    cases = []

    def case(name, fragment, mutate):
        n2, i2, c2 = copy.deepcopy(nesa), copy.deepcopy(ib), copy.deepcopy(cw)
        mutate(n2, i2, c2)
        cases.append((name, fragment, n2, i2, c2))

    case("IB course shown in UI before corpus", "ui_visible must be false",
         lambda n, i, c: i["courses"][0].__setitem__("ui_visible", True))
    case("made-up corpus subject string", "not one of the canon subject strings",
         lambda n, i, c: n["courses"][0].__setitem__("corpus_subject", "Year 8 Maths"))
    case("broken crosswalk reference", "does not resolve",
         lambda n, i, c: c["links"][0].__setitem__("to", "ib:aa.z9"))
    case("link inside one framework", "two different frameworks",
         lambda n, i, c: c["links"][0].__setitem__("to", "nesa:mav.gt"))
    case("link asks for SL on an HL-only subtopic", "to_levels",
         lambda n, i, c: c["links"].append({"id": "cw-999", "from": "nesa:mav.wwf", "to": "ib:aa.a4",
                                             "strength": "partial", "to_levels": ["SL"]}))
    case("subtopic wider than its parent", "wider than parent",
         lambda n, i, c: i["courses"][0]["topics"][0].__setitem__("levels", ["HL"]))
    case("IA weights broken", "sum to",
         lambda n, i, c: i["courses"][0]["assessment_components"][0]["weight_pct"].__setitem__("SL", 50))
    case("verified TBC code", "cannot be verified",
         lambda n, i, c: i["courses"][2]["topics"][0]["codes"][0].__setitem__("verified", True))
    case("typo in an outcome code", "doesn't fit scheme",
         lambda n, i, c: n["courses"][4]["topics"][0]["codes"][0].__setitem__("code", "MAV11-01"))
    case("unknown extra field", "unexpected property",
         lambda n, i, c: n["courses"][0].__setitem__("colour", "purple"))
    case("syllabus prose pasted as a title", "longer than",
         lambda n, i, c: i["courses"][0]["topics"][0].__setitem__("title", "x" * 200))
    case("duplicate node id", "duplicate id",
         lambda n, i, c: n["courses"][4]["topics"][1].__setitem__("id", "mav.wwf"))
    case("topic hours exceed course hours", "exceed course hours",
         lambda n, i, c: i["courses"][0]["topics"][0]["hours"].__setitem__("SL", 500))
    case("known gap that actually has a strong link", "listed as a gap",
         lambda n, i, c: c["known_gaps"].append({"node": "nesa:mav.gt", "note": "x"}))

    failed = 0
    for name, fragment, n2, i2, c2 in cases:
        errs, _ = run(schema, n2, i2, c2)
        ok = any(fragment in e for e in errs)
        print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok else f"  (got: {errs[:2]})"))
        failed += 0 if ok else 1
    clean, _ = run(schema, nesa, ib, cw)
    print(("  PASS  " if not clean else "  FAIL  ") + "unmodified samples are clean")
    failed += 1 if clean else 0
    print(f"selftest: {len(cases) + 1 - failed}/{len(cases) + 1} passed")
    return failed == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", default=HERE)
    ap.add_argument("--corpus", help="path to corpus/syllabus.json to check join keys")
    ap.add_argument("--html", help="path to index.html to check inline copies")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()

    p = lambda name: os.path.join(args.dir, name)
    schema = load(p("curriculum-framework.schema.json"))
    nesa, ib, cw = load(p("nesa-maths-sample.json")), load(p("ib-maths-sample.json")), load(p("crosswalk.json"))

    if args.selftest:
        sys.exit(0 if selftest(schema, nesa, ib, cw) else 1)

    corpus = load(args.corpus) if args.corpus else None
    errors, notes = run(schema, nesa, ib, cw, corpus, args.html)
    for n in notes:
        print("  info  " + n)
    for e in errors:
        print("  ERROR " + e)
    print(f"\n{'OK' if not errors else 'FAILED'}: {len(errors)} error(s), "
          f"{sum(len(list(walk_nodes(c['topics']))) for d in (nesa, ib) for c in d['courses'])} nodes, "
          f"{len(cw['links'])} crosswalk links")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
