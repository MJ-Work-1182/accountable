import json
from pathlib import Path

import pytest

from accountable import rules

CASES = json.loads((Path(__file__).parents[2] / "shared" / "expected-revenue-cases.json").read_text())


@pytest.mark.parametrize("case", CASES["cases"], ids=lambda c: f"{c['value_cents']}x{c['probability']}")
def test_expected_cents(case):
    assert rules.expected_cents(case["value_cents"], case["probability"]) == case["expected_cents"]


@pytest.mark.parametrize("total", CASES["totals"])
def test_rounded_per_deal_then_added(total):
    assert (
        sum(rules.expected_cents(d["value_cents"], d["probability"]) for d in total["deals"]) == total["expected_cents"]
    )
