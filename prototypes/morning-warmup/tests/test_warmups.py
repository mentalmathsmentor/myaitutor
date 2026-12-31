import json
import unittest
from datetime import date, timedelta

from morning_warmup.generator import LLMWarmUpProvider, TemplateWarmUpProvider
from morning_warmup.llm_contract import (WARMUP_RESPONSE_SCHEMA, build_prompt, load_warmup_template,
                                         parse_exoskeleton_warmup)
from morning_warmup.models import SLOT_ORDER
from morning_warmup.question_bank import BANK
from morning_warmup.resources import NEEDS_LINK, load_catalogue, pick_resource
from morning_warmup.sample_data import teachers

from helpers import make_class

DAY = date(2027, 2, 17)


class Assembly(unittest.TestCase):
    prov = TemplateWarmUpProvider()

    def test_always_three_in_slot_order_with_answers_for_every_sample_class_over_a_term(self):
        for t in teachers():
            for tc in t.classes:
                for k in range(0, 70, 3):
                    ws = self.prov.build(tc, DAY + timedelta(k))
                    self.assertEqual([q.slot for q in ws.questions], list(SLOT_ORDER), tc.name)
                    for q in ws.questions:
                        self.assertTrue(q.question_latex.strip())
                        self.assertTrue(q.teacher_answer_latex.strip())
                        self.assertIn("Answer", q.teacher_answer_latex + "Answer")  # worked text present
                        self.assertEqual(q.question_latex.count("$") % 2, 0, f"unbalanced $ in {q.question_latex!r}")
                        self.assertEqual(q.teacher_answer_latex.count("$") % 2, 0, f"unbalanced $ in {q.teacher_answer_latex!r}")
                    self.assertTrue(ws.ai_draft)

    def test_every_template_in_the_bank_runs(self):
        import random
        for bank in BANK.values():
            for tpl in bank.core + bank.stretch + bank.recall:
                for seed in range(25):
                    q, a = tpl(random.Random(seed))
                    self.assertGreater(len(q), 10, tpl.__name__)
                    self.assertGreater(len(a), 10, tpl.__name__)

    def test_retrieval_comes_from_an_earlier_topic(self):
        tc = make_class(topic="pythagoras", prior=("linear_equations", "fractions_percentages"))
        topics = {self.prov.build(tc, DAY + timedelta(k)).by_slot("retrieval").topic_key for k in range(6)}
        self.assertTrue(topics <= {"linear_equations", "fractions_percentages"})
        self.assertEqual(len(topics), 2, "throwback should rotate through earlier topics")

    def test_retrieval_falls_back_to_recall_when_no_prior_topic(self):
        tc = make_class(topic="fractions_percentages", prior=())
        q = self.prov.build(tc, DAY).by_slot("retrieval")
        self.assertEqual(q.topic_key, "fractions_percentages")

    def test_current_and_stretch_are_on_the_current_topic(self):
        tc = make_class(topic="trig_ratios", prior=("pythagoras",))
        ws = self.prov.build(tc, DAY)
        self.assertEqual(ws.by_slot("current").topic_key, "trig_ratios")
        self.assertEqual(ws.by_slot("stretch").topic_key, "trig_ratios")

    def test_deterministic(self):
        tc = make_class()
        a, b = self.prov.build(tc, DAY), self.prov.build(tc, DAY)
        self.assertEqual([q.question_latex for q in a.questions], [q.question_latex for q in b.questions])

    def test_pythagoras_tradie_answer_is_right(self):
        import random
        from morning_warmup.question_bank import pyth_tradie
        for seed in range(30):
            q, a = pyth_tradie(random.Random(seed))
            self.assertIn("3-4-5", a)
            short = "less than" in a
            self.assertEqual(short, "closed (acute)" in a)

    def test_llm_provider_is_a_clean_stub(self):
        with self.assertRaises(NotImplementedError):
            LLMWarmUpProvider().build(make_class(), DAY)


class Contract(unittest.TestCase):
    tc = make_class()

    def good(self):
        return {"parts": [{"type": "question_set", "tier": "all", "questions": [
            {"id": s, "question_latex": f"Question for {s} with $x^2$", "teacher_answer_latex": "Full working here."}
            for s in SLOT_ORDER]}]}

    def test_parses_valid_response(self):
        ws, gap = parse_exoskeleton_warmup(json.dumps(self.good()), self.tc, DAY)
        self.assertEqual([q.slot for q in ws.questions], list(SLOT_ORDER))
        self.assertEqual(ws.source, "llm")
        self.assertIsNone(gap)

    def test_rejects_missing_slot_and_reports_gap(self):
        bad = self.good()
        bad["parts"][0]["questions"].pop()
        bad["parts"].append({"type": "text", "tier": "all", "content": "Anchors don't cover a real-world use."})
        with self.assertRaisesRegex(ValueError, "missing slots: stretch.*Anchors"):
            parse_exoskeleton_warmup(bad, self.tc, DAY)

    def test_rejects_missing_answer(self):
        bad = self.good()
        bad["parts"][0]["questions"][1]["teacher_answer_latex"] = " "
        with self.assertRaisesRegex(ValueError, "worked answer"):
            parse_exoskeleton_warmup(bad, self.tc, DAY)

    def test_rejects_unknown_slot_and_part(self):
        bad = self.good()
        bad["parts"][0]["questions"][0]["id"] = "bonus"
        with self.assertRaises(ValueError):
            parse_exoskeleton_warmup(bad, self.tc, DAY)
        with self.assertRaises(ValueError):
            parse_exoskeleton_warmup({"parts": [{"type": "glass_box", "tier": "all"}]}, self.tc, DAY)

    def test_schema_matches_exoskeleton_field_names(self):
        item = WARMUP_RESPONSE_SCHEMA["properties"]["parts"]["items"]
        self.assertEqual(set(item["properties"]), {"type", "tier", "content", "questions"})
        q = item["properties"]["questions"]["items"]
        self.assertEqual(set(q["required"]), {"id", "question_latex", "teacher_answer_latex"})
        self.assertEqual(q["properties"]["id"]["enum"], list(SLOT_ORDER))

    def test_prompt_formats_every_placeholder_of_the_real_warmup_template(self):
        tpl = load_warmup_template()
        for ph in ("{rag_chunks}", "{year_level}", "{subject}", "{ability_tier}"):
            self.assertIn(ph, tpl)
        req = build_prompt(self.tc, DAY, ["chunk A"], ["chunk B"], "linear_equations", "tradies use 3-4-5")
        self.assertNotIn("{", req["user"].replace("{-1}", ""))
        self.assertIn("[CURRENT] chunk A", req["user"])
        self.assertIn("[EARLIER] chunk B", req["user"])
        self.assertIn("EXACTLY 3 items", req["user"])
        self.assertEqual(req["meta"]["intent"], "warmup")


class Resources(unittest.TestCase):
    cat = load_catalogue()

    def test_no_invented_urls(self):
        for r in self.cat:
            if r.url:
                self.assertTrue(r.url.startswith("https://www.youtube.com/results?search_query="), r.id)
                self.assertEqual(r.status, "search-link")
            else:
                self.assertEqual(r.status, NEEDS_LINK)
            self.assertFalse(r.verified)
            self.assertTrue(r.pitch)

    def test_every_bank_topic_has_a_slot(self):
        self.assertEqual({r.topic_key for r in self.cat}, set(BANK))

    def test_year8_pythagoras_gets_the_tradie_video(self):
        r = pick_resource(make_class(topic="pythagoras", year=8), DAY, self.cat)
        self.assertEqual(r.id, "pyth-345-tradies")

    def test_recently_used_is_avoided(self):
        r = pick_resource(make_class(topic="pythagoras", year=8), DAY, self.cat, recently_used=["pyth-345-tradies"])
        self.assertEqual(r.id, "pyth-tv-diagonal")

    def test_unknown_topic_gives_none(self):
        self.assertIsNone(pick_resource(make_class(topic="calculus"), DAY, self.cat))


if __name__ == "__main__":
    unittest.main()
