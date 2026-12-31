#!/usr/bin/env python3
"""Copy the three sample JSON files into index.html's inline <script type="application/json"> blocks,
so the page works from file:// with no fetch. Standard library only.

    python3 embed_data.py && python3 validate.py --html index.html
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {"nesa": "nesa-maths-sample.json", "ib": "ib-maths-sample.json", "crosswalk": "crosswalk.json"}


def main():
    html_path = os.path.join(HERE, "index.html")
    with open(html_path, encoding="utf-8") as f:
        html = f.read()
    for key, name in FILES.items():
        with open(os.path.join(HERE, name), encoding="utf-8") as f:
            data = json.load(f)
        blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        pattern = re.compile(r'(<script type="application/json" id="data-%s">)(.*?)(</script>)' % key, re.S)
        if not pattern.search(html):
            raise SystemExit(f"index.html has no data-{key} block")
        html = pattern.sub(lambda m: m.group(1) + blob + m.group(3), html, count=1)
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)
    print("embedded", ", ".join(FILES.values()), "into index.html")


if __name__ == "__main__":
    main()
