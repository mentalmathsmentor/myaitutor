import re
import unittest
from datetime import date

from morning_warmup.brief import build_brief
from morning_warmup.math_text import convert, render_inline
from morning_warmup.models import Resource
from morning_warmup.render_email import FOOTER_MARK, render_html, render_text
from morning_warmup.sample_data import engagement_history, teachers
from morning_warmup.school_calendar import nsw_eastern_2027

from helpers import make_class, make_teacher

DAY = date(2027, 2, 17)
EVIL = '<script>alert("x")</script> & "quotes" <img src=x onerror=alert(1)>'


def brief_for(teacher):
    return build_brief(teacher, DAY, [], nsw_eastern_2027())


class Escaping(unittest.TestCase):
    def test_topic_class_and_name_cannot_inject_html(self):
        tc = make_class(name='8<b>X</b>')
        tc.current_topic_label = EVIL
        tc.course = EVIL
        t = make_teacher([tc])
        t.first_name = EVIL
        html = render_html(brief_for(t))
        self.assertNotIn("<script>", html)
        self.assertNotIn("<img src=x", html)
        self.assertNotIn("<b>X</b>", html)
        self.assertIn("&lt;script&gt;", html)

    def test_question_text_is_escaped_but_maths_still_renders(self):
        out = render_inline('Is $x^2 < 4$ when **x** is 3? <iframe>')
        self.assertIn("&lt;iframe&gt;", out)
        self.assertIn("²", out)
        self.assertIn("&lt; 4", out)
        self.assertIn("<strong>x</strong>", out)

    def test_resource_url_must_be_a_youtube_search(self):
        b = brief_for(make_teacher())
        b.classes[0].resource = Resource("r", "pythagoras", "video", "T", "h", "p", "u", "q",
                                         url='javascript:alert(1)//https://www.youtube.com/results?search_query=x',
                                         status="search-link")
        html = render_html(b)
        self.assertNotIn("javascript:", html)
        self.assertIn("Needs a link — your pick", html)


class Content(unittest.TestCase):
    def setUp(self):
        hist = engagement_history()
        self.briefs = [build_brief(t, DAY, hist[t.id], nsw_eastern_2027()) for t in teachers()]

    def test_each_sample_email_has_every_class_and_the_review_mark(self):
        for b in self.briefs:
            html, txt = render_html(b), render_text(b)
            self.assertEqual(b.decision.status, "send")
            for cb in b.classes:
                self.assertIn(cb.teaching_class.name, html)
                self.assertIn(cb.teaching_class.name, txt)
            self.assertIn(FOOTER_MARK, html)
            self.assertIn(FOOTER_MARK, txt)
            self.assertEqual(html.count("Answers for you"), len(b.classes))
            for label in ("Use these", "Swap one", "Skip today"):
                self.assertEqual(html.count(label), len(b.classes))
            self.assertIn("Not checked yet", html)
            self.assertNotIn("<script", html.lower())

    def test_no_raw_latex_leaks_into_the_email(self):
        for b in self.briefs:
            for out in (render_html(b), render_text(b)):
                body = re.sub(r"<style.*?</style>", "", out, flags=re.S)
                raw = re.findall(r"\\(?:frac|sqrt|theta|times|circ|text|left|right)\b", body)
                self.assertEqual(raw, [])
                leftovers = re.findall(r".{0,40} dollars", body)
                self.assertEqual(leftovers, [], leftovers[:3])

    def test_dark_preview_forces_dark_rules(self):
        b = self.briefs[0]
        self.assertIn("prefers-color-scheme: dark", render_html(b))
        self.assertNotIn("prefers-color-scheme: dark", render_html(b, force_dark=True))
        self.assertIn("forced dark preview", render_html(b, force_dark=True))

    def test_email_is_table_layout_without_js_or_flex(self):
        html = render_html(self.briefs[1])
        self.assertIn('role="presentation"', html)
        self.assertNotIn("display:flex", html)
        self.assertNotIn("display:grid", html)

    def test_capped_send_explained(self):
        reyes = next(b for b in self.briefs if b.teacher.id == "t-reyes")
        self.assertTrue(reyes.decision.capped_by_first_class)
        self.assertIn("before the bell", render_html(reyes))


class MathText(unittest.TestCase):
    def test_conversions(self):
        self.assertEqual(convert(r"c^2 = a^2 + b^2", "text"), "c² = a² + b²")
        self.assertEqual(convert(r"\theta = \tan^{-1}\left(\frac{3}{4}\right)", "text"), "θ = tan⁻¹(3/4)")
        self.assertEqual(convert(r"\sqrt{225} = 15", "text"), "√225 = 15")
        self.assertEqual(convert(r"35^\circ", "text"), "35°")
        self.assertEqual(convert(r"V_0(1 - r)^n", "text"), "V₀(1 − r)ⁿ")

    def test_money_written_as_dollars_shows_as_dollar_sign(self):
        self.assertEqual(render_inline("A 90 dollar fee plus 1,200.50 dollars", "text"), "A $90 fee plus $1,200.50")
        self.assertEqual(render_inline("Total: $80 \\times 0.75 = 60$ dollars a month", "text"), "Total: 80 × 0.75 = $60 a month")


if __name__ == "__main__":
    unittest.main()
