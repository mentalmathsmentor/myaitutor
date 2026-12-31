"""Render a MorningBrief as an email-client-safe HTML email + plain-text alternative.

Email rules followed here (this is the one place inline styles are right):
- 600px single-column table layout, role="presentation" tables, no JS, no flexbox/grid.
- Light theme inline; dark theme via `@media (prefers-color-scheme: dark)` class
  overrides (Apple Mail, iOS Mail, Outlook for Mac) plus `[data-ogsc]` for
  Outlook.com. Gmail ignores both and auto-adjusts, so the light palette is
  chosen to survive inversion.
- Every dynamic string is HTML-escaped (names, topics, questions, URLs).
- Links are '#' placeholders; resource links must be https YouTube search URLs
  or they're shown as "needs a link".
"""
from __future__ import annotations

import html
from datetime import date

from .math_text import paragraphs, render_inline
from .models import SLOT_LABELS, ClassBrief, MorningBrief, Resource

E = lambda s: html.escape(str(s), quote=True)  # noqa: E731

FONT = "'Outfit','Segoe UI',Helvetica,Arial,sans-serif"
MONO = "'JetBrains Mono',Menlo,Consolas,'Courier New',monospace"

# (light-mode text accent, dark-mode neon, light tint, dark tint)
ACCENTS = [
    ("#6D28D9", "#B98CFF", "#F3EDFF", "#1B1433"),   # cosmic violet
    ("#0E7490", "#31DCF6", "#E8F8FB", "#0D2128"),   # neon cyan
    ("#A15C07", "#FFC61A", "#FFF6E0", "#241C08"),   # solar
    ("#0F766E", "#17CFB0", "#E6F7F4", "#0B231F"),   # aurora
]
SLOT_ICON = {"retrieval": "↺", "current": "●", "stretch": "↗"}
KIND_ICON = {"video": "🎬", "activity": "🧰", "image": "🖼️"}
ALLOWED_URL_PREFIX = "https://www.youtube.com/results?search_query="

FOOTER_MARK = "AI draft — teacher to review. Nothing goes to students until you say so."


def _dark_css(force: bool) -> str:
    rules = [".bg-page{background:#07080D !important}",
             ".card{background:#11141F !important;border-color:#242A44 !important}",
             ".tx{color:#ECEAF6 !important}", ".mu{color:#A1A6C0 !important}",
             ".ans{background:#0C0F18 !important;border-color:#2A3050 !important}",
             ".chip{background:#1B2034 !important;color:#C9CDE6 !important}",
             ".ai{background:#18122E !important;border-color:#3D2C70 !important}",
             ".btn2{border-color:#3A4166 !important;color:#ECEAF6 !important}",
             ".rule{border-color:#2A3050 !important}"]
    for i, (_, neon, _, tint) in enumerate(ACCENTS):
        rules.append(f".ac{i}{{color:{neon} !important}}")
        rules.append(f".bar{i}{{background:{neon} !important}}")
        rules.append(f".tint{i}{{background:{tint} !important;border-color:{neon}33 !important}}")
    body = "\n      ".join(rules)
    ogsc = "\n      ".join("[data-ogsc] " + r if not r.startswith("[") else r for r in rules)
    if force:
        return f"/* forced dark preview */\n      {body}"
    return (f"@media (prefers-color-scheme: dark) {{\n      {body}\n    }}\n"
            f"    /* Outlook.com dark mode */\n      {ogsc}")


def _md_block(md: str, size: int = 16, color_cls: str = "tx", color: str = "#1B1830", gap: int = 8) -> str:
    paras = paragraphs(md)
    out = []
    for i, p in enumerate(paras):
        mb = 0 if i == len(paras) - 1 else gap
        out.append(f'<p class="{color_cls}" style="margin:0 0 {mb}px 0;font-family:{FONT};font-size:{size}px;'
                   f'line-height:1.55;color:{color};">{render_inline(p)}</p>')
    return "\n".join(out)


def _safe_url(r: Resource) -> str | None:
    if r.url and r.url.startswith(ALLOWED_URL_PREFIX):
        return r.url
    return None


def _resource_card(cb: ClassBrief, i: int) -> str:
    r = cb.resource
    light, _, tint, _ = ACCENTS[i % 4]
    if r is None:
        return ""
    url = _safe_url(r)
    icon = KIND_ICON.get(r.kind, "✦")
    if url:
        cta = (f'<a href="{E(url)}" style="font-family:{FONT};font-size:14px;font-weight:600;color:{light};'
               f'text-decoration:none;" class="ac{i % 4}">Find it on YouTube&nbsp;→</a>')
        status = "Search link · you pick the clip"
    else:
        cta = (f'<span class="mu" style="font-family:{FONT};font-size:14px;font-weight:600;color:#615D7A;">'
               f'Needs a link — your pick</span>')
        status = "Needs a link — teacher to pick"
    verified = "" if r.verified else (
        f'<span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;'
        f'background:#FFF1C2;color:#7A4B00;font-family:{MONO};font-size:10px;letter-spacing:.06em;'
        f'text-transform:uppercase;">Not checked yet</span>')
    lead = "I found this" if r.kind == "video" else "Quick idea"
    return f"""
          <tr><td style="padding:18px 24px 0 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="tint{i % 4}"
                   style="background:{tint};border:1px solid {light}33;border-radius:14px;">
              <tr><td style="padding:16px 18px;">
                <p class="ac{i % 4}" style="margin:0 0 6px 0;font-family:{MONO};font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:{light};">
                  {icon}&nbsp; {E(lead)} for {E(cb.teaching_class.name)}{verified}
                </p>
                <p class="tx" style="margin:0 0 6px 0;font-family:{FONT};font-size:17px;font-weight:600;line-height:1.35;color:#1B1830;">{E(r.title)}</p>
                <p class="tx" style="margin:0 0 8px 0;font-family:{FONT};font-size:14px;line-height:1.55;color:#1B1830;">{E(r.pitch)}</p>
                <p class="mu" style="margin:0 0 12px 0;font-family:{FONT};font-size:13px;line-height:1.5;color:#615D7A;"><strong>Try:</strong> {E(r.suggested_use)}</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                  <td>{cta}</td>
                  <td align="right" class="mu" style="font-family:{MONO};font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#615D7A;">{E(status)}</td>
                </tr></table>
              </td></tr>
            </table>
          </td></tr>"""


def _buttons(i: int) -> str:
    return f"""
          <tr><td style="padding:18px 24px 24px 24px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td bgcolor="#7C3AED" style="border-radius:999px;background:#7C3AED;">
                <a href="#" style="display:inline-block;padding:11px 20px;font-family:{FONT};font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">✓&nbsp; Use these</a>
              </td>
              <td width="8" style="font-size:0;line-height:0;">&nbsp;</td>
              <td class="btn2" style="border:1px solid #D5D0E8;border-radius:999px;">
                <a href="#" class="tx" style="display:inline-block;padding:10px 18px;font-family:{FONT};font-size:14px;font-weight:600;color:#1B1830;text-decoration:none;">↻&nbsp; Swap one</a>
              </td>
              <td width="8" style="font-size:0;line-height:0;">&nbsp;</td>
              <td>
                <a href="#" class="mu" style="display:inline-block;padding:10px 8px;font-family:{FONT};font-size:14px;color:#615D7A;text-decoration:underline;">Skip today</a>
              </td>
            </tr></table>
          </td></tr>"""


def _class_card(cb: ClassBrief, i: int) -> str:
    tc, m = cb.teaching_class, cb.meeting
    light, neon, tint, _ = ACCENTS[i % 4]
    total_min = sum(q.minutes for q in cb.warmups.questions)
    q_rows, a_rows = [], []
    fallback_note = ""
    for n, q in enumerate(cb.warmups.questions, 1):
        label = SLOT_LABELS[q.slot]
        topic_note = ""
        if q.slot == "retrieval":
            if q.topic_key == tc.current_topic_key:
                fallback_note = "No earlier unit on record for this class yet, so the throwback is a quick recall."
            else:
                topic_note = f" · {E(q.topic_label)}"
        q_rows.append(f"""
              <tr><td style="padding:0 0 18px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                  <td width="34" valign="top" style="padding-top:1px;">
                    <div class="ac{i % 4}" style="width:26px;height:26px;line-height:26px;border-radius:999px;border:1.5px solid {light};text-align:center;font-family:{MONO};font-size:12px;font-weight:700;color:{light};">{n}</div>
                  </td>
                  <td valign="top">
                    <p style="margin:0 0 6px 0;font-family:{MONO};font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;">
                      <span class="ac{i % 4}" style="color:{light};">{SLOT_ICON[q.slot]} {E(label)}</span><span class="mu" style="color:#615D7A;">{topic_note} · ~{q.minutes} min</span>
                    </p>
                    {_md_block(q.question_latex, 16)}
                  </td>
                </tr></table>
              </td></tr>""")
        a_rows.append(f"""
                <tr><td style="padding:0 0 14px 0;">
                  <p class="ac{i % 4}" style="margin:0 0 4px 0;font-family:{MONO};font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:{light};">{n} · {E(label)}</p>
                  {_md_block(q.teacher_answer_latex, 14, "mu", "#4A4763", 6)}
                </td></tr>""")
    note_html = (f'<p class="mu" style="margin:0 0 14px 0;font-family:{FONT};font-size:12.5px;font-style:italic;color:#615D7A;">{E(fallback_note)}</p>'
                 if fallback_note else "")
    return f"""
      <!-- class card: {E(tc.name)} -->
      <tr><td style="padding:0 0 22px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card"
               style="background:#FFFFFF;border:1px solid #E4E1F0;border-radius:18px;overflow:hidden;">
          <tr><td class="bar{i % 4}" height="5" style="height:5px;line-height:5px;font-size:0;background:{light};">&nbsp;</td></tr>
          <tr><td style="padding:22px 24px 6px 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td valign="bottom">
                <p class="mu" style="margin:0 0 4px 0;font-family:{MONO};font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#615D7A;">{E(m.period)} · {m.start.strftime('%H:%M')}–{m.end.strftime('%H:%M')}</p>
                <p class="tx" style="margin:0;font-family:{FONT};font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1.1;color:#1B1830;">{E(tc.name)}</p>
                <p class="mu" style="margin:4px 0 0 0;font-family:{FONT};font-size:14px;color:#615D7A;">{E(tc.course)} · <span class="ac{i % 4}" style="color:{light};font-weight:600;">{E(tc.current_topic_label)}</span></p>
              </td>
              <td align="right" valign="bottom">
                <span class="chip" style="display:inline-block;padding:5px 10px;border-radius:999px;background:#F1EEFB;color:#4A4763;font-family:{MONO};font-size:11px;white-space:nowrap;">~{total_min} min</span>
              </td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:18px 24px 0 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              {''.join(q_rows)}
            </table>
            {note_html}
          </td></tr>
          <tr><td style="padding:0 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ans"
                   style="background:#F8F7FC;border:1px dashed #D9D4EA;border-radius:14px;">
              <tr><td style="padding:14px 18px 2px 18px;">
                <p class="mu" style="margin:0 0 12px 0;font-family:{MONO};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#615D7A;">Answers for you&nbsp;↓&nbsp; <span style="letter-spacing:0;text-transform:none;font-family:{FONT};">(full working, teacher eyes only)</span></p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  {''.join(a_rows)}
                </table>
              </td></tr>
            </table>
          </td></tr>
          {_resource_card(cb, i)}
          {_buttons(i)}
        </table>
      </td></tr>"""


def _run_sheet(brief: MorningBrief) -> str:
    rows = []
    for i, cb in enumerate(brief.classes):
        light = ACCENTS[i % 4][0]
        rows.append(f"""
                <tr>
                  <td class="rule" style="padding:9px 0;border-top:1px solid #ECE9F5;font-family:{MONO};font-size:12px;color:#615D7A;white-space:nowrap;" width="70"><span class="mu">{cb.meeting.start.strftime('%H:%M')}</span></td>
                  <td class="rule" style="padding:9px 0;border-top:1px solid #ECE9F5;font-family:{FONT};font-size:14px;font-weight:700;white-space:nowrap;" width="80"><span class="ac{i % 4}" style="color:{light};">{E(cb.teaching_class.name)}</span></td>
                  <td class="rule" style="padding:9px 0;border-top:1px solid #ECE9F5;font-family:{FONT};font-size:14px;color:#1B1830;"><span class="tx">{E(cb.teaching_class.current_topic_label)}</span></td>
                </tr>""")
    return "".join(rows)


def _why_now(brief: MorningBrief) -> str:
    d = brief.decision
    day = brief.day.strftime("%A")
    sent = d.send_at.strftime("%H:%M") if d.send_at else "—"
    usual = d.usual_first_check.strftime("%H:%M") if d.usual_first_check else None
    if d.basis == "teacher-set":
        return f"This lands at {sent} because that's the time you picked."
    if d.capped_by_first_class and usual:
        first = d.first_class_start.strftime("%H:%M")
        return (f"You usually open your email around {usual} on {day}s, but your first class starts at {first}, "
                f"so this came at {sent} to give you a proper look before the bell.")
    if d.basis == "weekday-history":
        return f"You usually open your email around {usual} on {day}s, so this lands at {sent}, just before."
    if d.basis == "all-weekdays":
        return (f"Your {day}s are a bit unpredictable, so this lands at {sent}, a few minutes before your usual "
                f"weekday check (around {usual}).")
    return f"We don't know your routine yet, so this lands at {sent}. Pick a time that suits you and we'll stick to it."


def render_html(brief: MorningBrief, force_dark: bool = False, school_name: str = "Sample High School") -> str:
    t = brief.teacher
    n = len(brief.classes)
    q_total = sum(len(cb.warmups.questions) for cb in brief.classes)
    min_total = sum(q.minutes for cb in brief.classes for q in cb.warmups.questions)
    first_bell = brief.classes[0].meeting.start.strftime("%H:%M") if brief.classes else "—"
    day_long = brief.day.strftime("%A")
    day_num = brief.day.strftime("%d/%m/%Y")
    class_word = "class" if n == 1 else "classes"
    preheader = (f"{n} {class_word} today · a throwback, today's topic and a real-world stretch for each · "
                 f"answers included.")
    cards = "".join(_class_card(cb, i) for i, cb in enumerate(brief.classes))
    return f"""<!DOCTYPE html>
<html lang="en-AU" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>{E(brief.subject_line)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700&amp;family=JetBrains+Mono:wght@500;700&amp;display=swap" rel="stylesheet">
  <style>
    :root {{ color-scheme: light dark; supported-color-schemes: light dark; }}
    body {{ margin:0 !important; padding:0 !important; width:100% !important; }}
    a {{ text-decoration:none; }}
    sup, sub {{ font-size:0.72em; line-height:0; }}
    @media screen and (max-width:620px) {{
      .wrap {{ width:100% !important; }}
      .pad {{ padding-left:14px !important; padding-right:14px !important; }}
      .hero {{ font-size:26px !important; }}
    }}
    {_dark_css(force_dark)}
  </style>
</head>
<body class="bg-page" style="margin:0;padding:0;background:#EEECF6;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">{E(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" style="background:#EEECF6;">
    <tr><td align="center" class="pad" style="padding:28px 16px 40px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="wrap" style="width:600px;max-width:600px;">

      <!-- hero -->
      <tr><td style="padding:0 0 22px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0B0D17"
               style="background:#0B0D17;background-image:linear-gradient(135deg,#0B0D17 0%,#1F1344 52%,#0B2A36 100%);border-radius:22px;overflow:hidden;">
          <tr><td style="padding:26px 28px 6px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="font-family:{MONO};font-size:12px;font-weight:700;letter-spacing:.22em;color:#31DCF6;">MAIT<span style="color:#B98CFF;">&nbsp;/&nbsp;</span><span style="color:#ECEAF6;font-weight:500;">MORNING WARM-UP</span></td>
              <td align="right" style="font-family:{MONO};font-size:12px;letter-spacing:.08em;color:#A1A6C0;">{E(day_long)} {E(day_num)}</td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:18px 28px 0 28px;">
            <p class="hero" style="margin:0;font-family:{FONT};font-size:32px;font-weight:700;letter-spacing:-.02em;line-height:1.15;color:#FFFFFF;">Morning, {E(t.first_name)} <span style="color:#FFC61A;">☀</span></p>
            <p style="margin:12px 0 0 0;font-family:{FONT};font-size:16px;line-height:1.55;color:#CFD2E6;">
              You've got <strong style="color:#FFFFFF;">{n} {class_word}</strong> today. Each one's got a throwback, a today's-topic question and a real-world stretch, roughly {min_total} minutes of openers all up. Have a squiz, swap anything that doesn't fit, and you're set.
            </p>
          </td></tr>
          <tr><td style="padding:20px 28px 24px 28px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="padding:6px 12px;border-radius:999px;background:#1E2238;font-family:{MONO};font-size:12px;color:#ECEAF6;white-space:nowrap;">{n} {class_word}</td>
              <td width="8"></td>
              <td style="padding:6px 12px;border-radius:999px;background:#1E2238;font-family:{MONO};font-size:12px;color:#ECEAF6;white-space:nowrap;">{q_total} questions</td>
              <td width="8"></td>
              <td style="padding:6px 12px;border-radius:999px;background:#1E2238;font-family:{MONO};font-size:12px;color:#FFC61A;white-space:nowrap;">first bell {first_bell}</td>
            </tr></table>
          </td></tr>
          <tr><td height="4" style="height:4px;line-height:4px;font-size:0;background:#FFC61A;background-image:linear-gradient(90deg,#FFC61A,#B98CFF,#31DCF6);">&nbsp;</td></tr>
        </table>
      </td></tr>

      <!-- run sheet -->
      <tr><td style="padding:0 0 22px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="card"
               style="background:#FFFFFF;border:1px solid #E4E1F0;border-radius:18px;">
          <tr><td style="padding:18px 24px 12px 24px;">
            <p class="mu" style="margin:0 0 8px 0;font-family:{MONO};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#615D7A;">Today's run sheet</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">{_run_sheet(brief)}
            </table>
          </td></tr>
        </table>
      </td></tr>
{cards}
      <!-- footer -->
      <tr><td style="padding:4px 0 0 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ai"
               style="background:#F3EEFF;border:1px solid #DCCEFB;border-radius:16px;">
          <tr><td style="padding:16px 20px;">
            <p class="tx" style="margin:0;font-family:{FONT};font-size:15px;font-weight:700;line-height:1.45;color:#2E1065;">⚑&nbsp; {E(FOOTER_MARK)}</p>
            <p class="mu" style="margin:6px 0 0 0;font-family:{FONT};font-size:13px;line-height:1.5;color:#5B4B8A;">Every question and answer here was drafted by AI from the syllabus. Give it a once-over, it's yours to change.</p>
          </td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:18px 8px 0 8px;">
        <p class="mu" style="margin:0 0 10px 0;font-family:{FONT};font-size:13px;line-height:1.55;color:#615D7A;"><strong>Why now?</strong> {E(_why_now(brief))}</p>
        <p class="mu" style="margin:0 0 14px 0;font-family:{FONT};font-size:13px;color:#615D7A;">
          <a href="#" class="ac0" style="color:#6D28D9;text-decoration:underline;">Change my time</a> &nbsp;·&nbsp;
          <a href="#" class="ac0" style="color:#6D28D9;text-decoration:underline;">Pause for a week</a> &nbsp;·&nbsp;
          <a href="#" class="ac0" style="color:#6D28D9;text-decoration:underline;">Turn off morning warm-ups</a>
        </p>
        <p class="mu" style="margin:0;font-family:{MONO};font-size:11px;letter-spacing:.06em;color:#8C88A6;">MAIT · MyAITutor.au · for {E(t.display_name)}, {E(school_name)} · prototype preview, not sent</p>
      </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
"""


def render_text(brief: MorningBrief) -> str:
    t, d = brief.teacher, brief.decision
    n = len(brief.classes)
    lines = [
        f"MAIT / MORNING WARM-UP — {brief.day.strftime('%A %d/%m/%Y')}",
        "",
        f"Morning, {t.first_name}!",
        "",
        f"You've got {n} {'class' if n == 1 else 'classes'} today. Each one's got a throwback, a today's-topic "
        f"question and a real-world stretch. Have a squiz, swap anything that doesn't fit, and you're set.",
        "",
        "TODAY'S RUN SHEET",
    ]
    for cb in brief.classes:
        lines.append(f"  {cb.meeting.start.strftime('%H:%M')}  {cb.teaching_class.name:<7} {cb.teaching_class.current_topic_label}")
    for cb in brief.classes:
        tc, m = cb.teaching_class, cb.meeting
        lines += ["", "=" * 64,
                  f"{tc.name} · {m.period} {m.start.strftime('%H:%M')}–{m.end.strftime('%H:%M')}",
                  f"{tc.course} · {tc.current_topic_label}", "=" * 64, ""]
        for k, q in enumerate(cb.warmups.questions, 1):
            extra = f" · {q.topic_label}" if q.slot == "retrieval" and q.topic_key != tc.current_topic_key else ""
            lines.append(f"{k}. [{SLOT_LABELS[q.slot]}{extra} · ~{q.minutes} min]")
            for p in paragraphs(q.question_latex):
                lines.append("   " + render_inline(p, "text"))
            lines.append("")
        lines.append("--- Answers for you (teacher eyes only) " + "-" * 24)
        for k, q in enumerate(cb.warmups.questions, 1):
            lines.append(f"{k}. {SLOT_LABELS[q.slot]}")
            for p in paragraphs(q.teacher_answer_latex):
                lines.append("   " + render_inline(p, "text"))
            lines.append("")
        r = cb.resource
        if r:
            lines.append(f"{'I found this' if r.kind == 'video' else 'Quick idea'} for {tc.name}: {r.title}")
            lines.append(f"   {r.pitch}")
            lines.append(f"   Try: {r.suggested_use}")
            url = _safe_url(r)
            lines.append(f"   {'Search: ' + url if url else 'Needs a link — teacher to pick'}"
                         f"{'' if r.verified else '  (not checked yet)'}")
            lines.append("")
        lines.append("   [Use these: #]  [Swap one: #]  [Skip today: #]")
    lines += ["", "-" * 64, FOOTER_MARK, "",
              "Why now? " + _why_now(brief), "",
              "Change my time: #  ·  Pause for a week: #  ·  Turn off morning warm-ups: #", "",
              f"MAIT · MyAITutor.au · for {t.display_name} · prototype preview, not sent"]
    return "\n".join(lines) + "\n"
