"""Turn MAIT-format Markdown+LaTeX into email-safe HTML and plain text.

Email clients run no JavaScript, so KaTeX can't render in an inbox. This tiny
converter covers the LaTeX subset the warm-up bank uses and maps it to Unicode
(superscripts, √, θ, °, ×, fraction slash). Everything literal is HTML-escaped,
so nothing in a topic name or question can inject markup.

Production note: for richer maths, pre-render server-side (KaTeX → MathML for
Apple Mail, or SVG/PNG images with alt text for Gmail/Outlook).
"""
from __future__ import annotations

import html
import re

SUP = str.maketrans("0123456789+-−=()n", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿ")
SUB = str.maketrans("0123456789+-=()", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎")
SUP_OK = set("0123456789+-−=()n")
SUB_OK = set("0123456789+-=()")

SYMBOLS = {
    "theta": "θ", "pi": "π", "alpha": "α", "beta": "β", "times": "×", "div": "÷", "approx": "≈",
    "le": "≤", "leq": "≤", "ge": "≥", "geq": "≥", "neq": "≠", "ne": "≠", "cdot": "·",
    "Rightarrow": "⇒", "rightarrow": "→", "to": "→", "infty": "∞", "in": "∈", "pm": "±",
    "circ": "°", "%": "%", "$": "$", ",": "\u2009", ";": " ", "quad": "  ", "qquad": "    ",
    "{": "{", "}": "}", "&": "&", "_": "_", " ": " ",
}
FUNCS = {"sin", "cos", "tan", "log", "ln", "exp"}
DROP = {"displaystyle", "left", "right", "big", "Big", "textstyle"}
TEXTLIKE = {"text", "mathrm", "textbf", "operatorname"}
SIMPLE = re.compile(r"^[A-Za-z0-9.%\u2212\u00b0]{1,5}$")


class _Parser:
    def __init__(self, src: str, mode: str):
        self.s, self.i, self.mode = src, 0, mode

    def _group(self) -> str:
        """Raw source of the next {group} or single token."""
        s = self.s
        while self.i < len(s) and s[self.i] == " ":
            self.i += 1
        if self.i >= len(s):
            return ""
        if s[self.i] == "{":
            depth, start = 0, self.i
            while self.i < len(s):
                if s[self.i] == "{":
                    depth += 1
                elif s[self.i] == "}":
                    depth -= 1
                    if depth == 0:
                        self.i += 1
                        return s[start + 1:self.i - 1]
                self.i += 1
            return s[start + 1:]
        if s[self.i] == "\\":
            m = re.match(r"\\([A-Za-z]+|.)", s[self.i:])
            self.i += len(m.group(0))
            return m.group(0)
        ch = s[self.i]
        self.i += 1
        return ch

    def _esc(self, t: str) -> str:
        return html.escape(t, quote=True) if self.mode == "html" else t

    def parse(self) -> str:
        out, s = [], self.s
        while self.i < len(s):
            ch = s[self.i]
            if ch == "\\":
                m = re.match(r"\\([A-Za-z]+|.)", s[self.i:])
                name = m.group(1)
                self.i += len(m.group(0))
                if name in DROP:
                    continue
                if name in TEXTLIKE:
                    out.append(self._esc(self._group()))
                elif name == "frac":
                    num = convert(self._group(), self.mode)
                    den = convert(self._group(), self.mode)
                    out.append(self._frac(num, den))
                elif name == "sqrt":
                    inner = convert(self._group(), self.mode)
                    plain_inner = html.unescape(re.sub(r"<[^>]+>", "", inner))
                    out.append("√" + (inner if SIMPLE.match(plain_inner) else f"({inner})"))
                elif name == "mathbb":
                    g = self._group()
                    out.append({"R": "ℝ", "N": "ℕ", "Z": "ℤ", "Q": "ℚ"}.get(g, self._esc(g)))
                elif name in FUNCS:
                    out.append(name + " ")
                elif name in SYMBOLS:
                    out.append(self._esc(SYMBOLS[name]))
                else:
                    out.append(self._esc(name))
            elif ch in "^_":
                self.i += 1
                if out and out[-1].endswith(" "):
                    out[-1] = out[-1].rstrip()
                raw = self._group()
                out.append(self._script(raw, ch))
            elif ch in "{}":
                self.i += 1
            elif ch == "-":
                self.i += 1
                out.append("−")
            elif ch.isalpha():
                j = self.i
                while j < len(s) and s[j].isalpha():
                    j += 1
                word = s[self.i:j]
                self.i = j
                if self.mode == "html" and len(word) == 1:
                    out.append(f"<i>{self._esc(word)}</i>")
                else:
                    out.append(self._esc(word))
            elif ch == " ":
                self.i += 1
                if out and not out[-1].endswith(" "):
                    out.append(" ")
            else:
                self.i += 1
                out.append(self._esc(ch))
        return "".join(out).strip()

    def _frac(self, num: str, den: str) -> str:
        pn = html.unescape(re.sub(r"<[^>]+>", "", num))
        pd = html.unescape(re.sub(r"<[^>]+>", "", den))
        if self.mode == "html":
            if SIMPLE.match(pn) and SIMPLE.match(pd):
                return f"<sup>{num}</sup>&frasl;<sub>{den}</sub>"
            return f"({num})/({den})"
        wrap = lambda t: t if SIMPLE.match(t) else f"({t})"
        return f"{wrap(num)}/{wrap(den)}"

    def _script(self, raw: str, kind: str) -> str:
        if raw in ("\\circ", "\\degree"):
            return "°"
        inner = convert(raw, "text").replace("−", "-")
        ok = SUP_OK if kind == "^" else SUB_OK
        if inner and all(c in ok for c in inner):
            return inner.translate(SUP if kind == "^" else SUB)
        if self.mode == "html":
            tag = "sup" if kind == "^" else "sub"
            return f"<{tag}>{convert(raw, 'html')}</{tag}>"
        return f"{kind}({inner})"


def convert(tex: str, mode: str = "html") -> str:
    """Convert a LaTeX maths fragment (no $ delimiters) to HTML or plain text."""
    return _Parser(tex, mode).parse()


_MATH = re.compile(r"\$\$(.+?)\$\$|\$(.+?)\$", re.S)
_DOLLARS = re.compile(r"(\d[\d,]*(?:\.\d+)?) dollars?\b")


def _prose(text: str, mode: str) -> str:
    text = _DOLLARS.sub(lambda m: "$" + m.group(1), text)
    if mode == "html":
        text = html.escape(text, quote=True)
        text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
        text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    else:
        text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
        text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"\1", text)
    return text


MATH_SPAN = ("font-family:'Cambria Math','STIX Two Math','Times New Roman',Georgia,serif;"
             "font-size:1.08em;white-space:nowrap;")


def render_inline(md: str, mode: str = "html") -> str:
    """One paragraph of Markdown with $…$ maths."""
    out, pos = [], 0
    for m in _MATH.finditer(md):
        out.append(_prose(md[pos:m.start()], mode))
        tex = m.group(1) or m.group(2)
        conv = convert(tex, mode)
        # "$… = 60$ dollars" -> "… = $60": move the unit onto the trailing number.
        tail = re.match(r" dollars?\b", md[m.end():])
        num = re.search(r"(\d[\d,]*(?:\.\d+)?)$", conv)
        if tail and num:
            conv = conv[:num.start()] + "$" + num.group(1)
            pos_after = m.end() + tail.end()
        else:
            pos_after = m.end()
        out.append(f'<span style="{MATH_SPAN}">{conv}</span>' if mode == "html" else conv)
        pos = pos_after
    out.append(_prose(md[pos:], mode))
    return "".join(out).strip()


def paragraphs(md: str) -> list[str]:
    return [p.strip() for p in re.split(r"\n\s*\n", md) if p.strip()]
