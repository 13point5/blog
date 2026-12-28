"""Dataset contracts and semantic regressions for the broad art/diagram briefs."""
from collections import Counter
import math

import pytest

from . import broad_prompts as prompts


def by_title(title):
    return next(row for split in ("train", "heldout") for row in prompts.dataset(split)
                if row["spec"].get("title") == title)


def transitions(spec, source, label=None):
    return {edge["target"] for edge in spec["edges"] if edge["source"] == source
            and (label is None or edge["label"] == label)}


def test_broad_split_is_balanced_unique_and_stable():
    train, heldout = prompts.dataset("train"), prompts.dataset("heldout")
    assert (len(train), len(heldout)) == (256, 50)
    assert Counter(row["domain"] for row in train) == dict.fromkeys(prompts.VERSION_METADATA["heldout_per_domain"], 16)
    assert Counter(row["domain"] for row in heldout) == prompts.VERSION_METADATA["heldout_per_domain"]
    assert Counter(row["kind"] for row in train) == {"diagram":128, "illustration":128}
    assert len({row["prompt"] for row in train + heldout}) == 306
    assert {row["subject"].casefold() for row in train}.isdisjoint(row["subject"].casefold() for row in heldout)
    assert train == prompts.dataset("train")
    assert all("Format: icon" not in row["prompt"] and "56 pixels" not in row["prompt"] for row in train + heldout)
    assert prompts.audit()["database_references_valid"]


def test_returned_specs_cannot_mutate_future_prompts():
    first = prompts.dataset("train")
    first[0]["spec"]["series"][0]["values"][0] = -100
    first[0]["prompt"] = "changed"
    current = prompts.dataset("train")[0]
    assert current["spec"]["series"][0]["values"][0] == .2
    assert current["prompt"] != "changed"


def test_progress_cohort_is_diverse_and_keeps_all_heldout_scenarios():
    from .run import evaluation_items,evaluation_repeats,evaluation_config
    from types import SimpleNamespace
    rows=evaluation_items('v4')
    assert {r['id'] for r in rows}=={r['id'] for r in prompts.dataset('heldout')}
    assert len({r['domain'] for r in rows[:8]})==8
    assert Counter(r['kind'] for r in rows[:8])=={'diagram':4,'illustration':4}
    assert evaluation_repeats({'dataset':'v4','judge_protocol':'openverify-broad-v4','verifier_repeats':4})==2
    config=evaluation_config(SimpleNamespace(dataset='v4',max_tokens=32768,seed=17))
    assert len(config['generation_prompt_hash'])==64
    assert all('inside its intended containers' in r['prompt'] for r in rows if r['kind']=='diagram')


def test_failed_render_and_syntax_branches_both_preserve_failure():
    spec = by_title("Render and inspect")["spec"]
    assert transitions(spec, "c", "No") == {"f"}
    assert transitions(spec, "d") == {"g"}
    assert transitions(spec, "g", "No") == {"f"}
    assert transitions(spec, "g", "Yes") == {"e"}
    assert set(spec["decisions"]) == {"c", "g"}


def test_rain_interrupts_watering_and_requires_moisture_recheck():
    spec = by_title("Irrigation cycle")["spec"]
    for state in ("Dry", "Watering", "Soaking"):
        assert "RainHold" in transitions(spec, state)
    assert transitions(spec, "RainHold") == {"Soaking"}
    assert transitions(spec, "Soaking", "soak complete: still dry") == {"Watering"}
    assert transitions(spec, "Soaking", "soak complete: moist enough") == {"Satisfied"}


def test_waiting_scheduler_jobs_have_recheck_paths():
    spec = by_title("Schedule dependency graph")["spec"]
    assert transitions(spec, "c") == {"b"}  # dependency event rechecks blocked work
    assert transitions(spec, "e") == {"d"}  # capacity event rechecks ready work
    assert transitions(spec, "b", "Yes") == {"d"}
    assert transitions(spec, "d", "Yes") == {"f"}


def test_uart_control_has_a_data_observation_path():
    spec = by_title("UART receiver")["spec"]
    assert "ctrl" in transitions(spec, "rx")
    assert "ctrl" in transitions(spec, "sample")
    assert "shift" in transitions(spec, "sample")


def test_numeric_fixture_geometry_and_gray_table_are_consistent():
    geometry = by_title("Right-triangle altitude")["spec"]["points"]
    a, b, c, h = (geometry[k] for k in ("A", "B", "C", "H"))
    assert math.dist(b, c) == pytest.approx(5)
    assert math.dist(a, h) == pytest.approx(2.4)
    assert sum((h[i]-a[i])*(c[i]-b[i]) for i in range(2)) == pytest.approx(0)
    table = by_title("Binary to Gray")["spec"]["truth_table"]
    values = [int(row["gray"], 2) for row in table]
    assert values == [i ^ (i >> 1) for i in range(8)]
    assert all((a ^ b).bit_count() == 1 for a, b in zip(values, values[1:] + values[:1]))


def test_chart_categorical_axes_and_semantic_subjects_match_the_data():
    bar = by_title("Time per training step")["spec"]
    assert bar["x_axis"]["scale"] == "categorical"
    curve = by_title("Clipped updates")
    assert "reference line" in curve["subject"]
    assert curve["spec"]["reference_lines"] == [{"y":.15, "label":"Reference 0.15"}]
    elapsed = by_title("Reward versus elapsed time")
    assert "elapsed time" in elapsed["subject"]
    assert elapsed["spec"]["x_axis"]["label"] == "Elapsed minutes"


def test_heldout_hogwarts_scene_is_not_the_training_courtyard():
    heldout = [row["prompt"] for row in prompts.dataset("heldout") if row["domain"] == "hogwarts"]
    assert any("Quidditch pitch" in text and "line-marking cart" in text for text in heldout)
    assert not any("courtyard" in text.casefold() for text in heldout)
