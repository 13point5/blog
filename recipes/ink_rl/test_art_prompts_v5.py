"""Continuity, balance and leakage regressions for the prepared art expansion."""
from collections import Counter
from copy import deepcopy
import hashlib
import json

import pytest

from . import art_prompts_v5 as prompts
from . import broad_prompts as base


def serialized(rows):
    return json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def test_v5_has_exact_art_weighting_without_losing_v4_training_rows():
    train = prompts.dataset("train")
    assert len(train) == 512
    assert Counter(row["kind"] for row in train) == {"illustration":384, "diagram":128}
    assert Counter(row["domain"] for row in train) == prompts.VERSION_METADATA["train_per_domain"]
    assert serialized(train[:256]) == serialized(base.dataset("train"))
    added = train[256:]
    assert Counter(row["domain"] for row in added) == dict.fromkeys(base.ILLUSTRATION_SCENES, 32)
    assert all(row["kind"] == "illustration" and row["spec"]["type"] == "scene" for row in added)
    assert all(prompts.VERSION_METADATA["train_per_domain"][domain] == 16 for domain in base.TECHNICAL_DOMAINS)


def test_entire_benchmark_is_byte_identical_and_has_a_frozen_digest():
    heldout = prompts.dataset("heldout")
    assert len(heldout) == 50
    assert serialized(heldout) == serialized(base.dataset("heldout"))
    assert hashlib.sha256(serialized(heldout)).hexdigest() == prompts.V4_HELDOUT_SHA256
    assert Counter(row["kind"] for row in heldout) == {"illustration":24, "diagram":26}
    assert prompts.VERSION_METADATA["heldout_sha256"] == prompts.V4_HELDOUT_SHA256


def test_ids_scenarios_and_prompts_are_unique_with_independent_returned_objects():
    train, heldout = prompts.dataset("train"), prompts.dataset("heldout")
    rows = train + heldout
    assert len({row["id"] for row in rows}) == len({row["prompt"] for row in rows}) == 562
    assert len({row["subject"].casefold() for row in rows}) == 562
    assert train == prompts.dataset("train")
    train[0]["spec"]["series"][0]["values"][0] = -999
    train[256]["spec"]["required_content"] = "Changed outside the dataset"
    heldout[-1]["prompt"] = "Changed benchmark outside the dataset"
    assert prompts.dataset("train")[0] == base.dataset("train")[0]
    assert prompts.dataset("train")[256]["spec"]["required_content"] != train[256]["spec"]["required_content"]
    assert prompts.dataset("heldout")[-1] == base.dataset("heldout")[-1]


def test_added_briefs_are_full_size_art_without_icon_or_stroke_weight_targets():
    added = prompts.dataset("train")[256:]
    for row in added:
        assert row["spec"]["required_content"] in row["prompt"]
        assert "full-size composition" in row["prompt"]
        assert "outline sketch" in row["prompt"]
        assert not any(term in row["prompt"].casefold() for term in
                       ("pixel art", "56 pixel", "56-pixel", "icon", "thick stroke", "thick line", "small drawing"))


def test_audit_reports_composition_and_keeps_semantic_limits_explicit():
    report = prompts.audit()
    assert report["counts"] == {"train":512, "heldout":50}
    assert report["unique_prompts"] == 562
    assert report["retained_train_count"] == report["added_train_count"] == 256
    assert report["v4_training_prefix_unchanged"] and report["v4_heldout_bytes_unchanged"]
    assert report["technical_fixtures_valid"]
    assert "Prepared next dataset" in report["status"]
    assert any("cannot prove semantic independence" in text for text in report["limitations"])
    assert report["closest_added_heldout_pairs"] == prompts.closest_heldout_scenes()


def test_audit_catches_a_heldout_scene_inserted_under_a_new_training_id(monkeypatch):
    changed = deepcopy(prompts.ADDITIONS)
    heldout = next(row for row in base.dataset("heldout") if row["domain"] == "books")
    changed["books"][0] = heldout["spec"]["required_content"]
    monkeypatch.setattr(prompts, "ADDITIONS", changed)
    with pytest.raises(ValueError, match="scenario overlap"):
        prompts.audit()


def test_audit_rejects_duplicate_added_scenes(monkeypatch):
    changed = deepcopy(prompts.ADDITIONS)
    changed["cafes"][1] = changed["cafes"][0]
    monkeypatch.setattr(prompts, "ADDITIONS", changed)
    with pytest.raises(ValueError, match="duplicate prompt"):
        prompts.audit()


def test_lexical_review_surfaces_a_heldout_scene_with_an_extra_prop(monkeypatch):
    changed = deepcopy(prompts.ADDITIONS)
    heldout = next(row for row in base.dataset("heldout") if row["domain"] == "books")
    changed["books"][0] = heldout["spec"]["required_content"] + " Include a wicker basket."
    monkeypatch.setattr(prompts, "ADDITIONS", changed)
    match, = prompts.closest_heldout_scenes(1)
    assert match["train_id"] == "train-books-16" and match["heldout_id"] == heldout["id"]
    assert match["word_jaccard"] > .8


def test_audit_detects_upstream_benchmark_edits_instead_of_silently_rebaselining(monkeypatch):
    original = base.dataset
    def modified(split):
        rows = original(split)
        if split == "heldout":
            rows[-1]["prompt"] += " Added later."
        return rows
    monkeypatch.setattr(base, "dataset", modified)
    with pytest.raises(ValueError, match="frozen v4 benchmark"):
        prompts.audit()


def test_unknown_split_is_rejected():
    with pytest.raises(ValueError, match="split must be"):
        prompts.dataset("validation")
