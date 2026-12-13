from pathlib import Path

import pytest

from phylo_network.exhaustive import _is_isomorphic_network, exhaustive_search
from phylo_network.displayed import displays_trees
from phylo_network.guided import guided_search
from phylo_network.io import load_network, load_tree_pair, parse_newick
from phylo_network.validators import validate_structure


ROOT = Path(__file__).resolve().parents[1]
DEMO_DIR = ROOT / "data" / "simulated" / "one_reticulation_3taxa"


def test_guided_identical_trees_h0() -> None:
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((C,B),A);")
    result = guided_search(first, second)
    assert result.status == "found_h0"
    assert result.optimal_h == 0
    assert len(result.solutions) == 1


def test_guided_recovers_demo_network() -> None:
    first, second = load_tree_pair(
        DEMO_DIR / "tree_1.nwk",
        DEMO_DIR / "tree_2.nwk",
    )
    expected = load_network(DEMO_DIR / "network.json")
    result = guided_search(first, second)
    assert result.status == "found_h1"
    assert result.optimal_h == 1
    assert len(result.solutions) == 1
    assert _is_isomorphic_network(result.solutions[0], expected)
    assert result.stats.method == "guided"
    assert result.stats.common_subtrees_found >= 0


def test_guided_matches_exhaustive_regression_on_general_class() -> None:
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((A,B),C);")
    guided = guided_search(first, second, class_mode="general", beam_width=128)
    exhaustive = exhaustive_search(first, second, class_mode="general")
    assert guided.status == exhaustive.status == "found_h1"
    assert len(guided.solutions) == len(exhaustive.solutions)


@pytest.mark.parametrize("beam_width", [1, 2])
def test_guided_small_beam_returns_only_selected_valid_results(beam_width: int) -> None:
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((A,B),C);")
    result = guided_search(first, second, class_mode="general", beam_width=beam_width)
    assert result.status in {"found_h1", "incomplete"}
    for solution in result.solutions:
        validate_structure(solution, expected_labels={"A", "B", "C"}, max_reticulations=1)
        assert displays_trees(solution, first, second)
    if beam_width == 1:
        assert result.stats.candidates_examined == 1
        assert result.stats.branches_pruned > 0
        assert result.complete is False


def test_guided_beam_larger_than_candidate_count_is_complete_for_checked_scope() -> None:
    first = parse_newick("(A,B);")
    second = parse_newick("(B,A);")
    exhaustive = exhaustive_search(first, second, class_mode="general")
    result = guided_search(first, second, class_mode="general", beam_width=1000)
    assert result.stats.branches_pruned == 0
    assert result.complete is True
    assert result.status in {"found_h0", "found_h1", "no_solution"}
    assert len(result.solutions) <= len(exhaustive.solutions)


def test_guided_found_solution_with_pruning_is_incomplete() -> None:
    first = parse_newick("((A,C),B);")
    second = parse_newick("(A,(B,C));")
    result = guided_search(first, second, beam_width=1)
    if result.stats.branches_pruned:
        assert result.status == "incomplete"
        assert result.complete is False
        if result.solutions:
            assert result.optimal_h == 1


def test_guided_deduplicates_isomorphic_solutions_in_general_class() -> None:
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((A,B),C);")
    result = guided_search(first, second, class_mode="general", beam_width=128)
    for left_index, left in enumerate(result.solutions):
        for right in result.solutions[left_index + 1:]:
            assert not _is_isomorphic_network(left, right)


def test_guided_rejects_invalid_candidates_and_not_displayed_pairs() -> None:
    first = parse_newick("((A,C),B);")
    second = parse_newick("(A,(B,C));")
    result = guided_search(first, second, beam_width=128)
    assert result.complete is True
    assert result.status == "found_h1"
    assert result.stats.passed_structure < result.stats.candidates_generated

    mismatched = guided_search(
        parse_newick("(((A,B),C),D);"),
        parse_newick("(((B,C),D),A);"),
        beam_width=128,
    )
    assert mismatched.status == "no_solution"
    assert mismatched.complete is True
    assert mismatched.solutions == []


def test_guided_is_invariant_to_input_order() -> None:
    first = parse_newick("(A,(B,C));")
    second = parse_newick("((A,B),C);")
    forward = guided_search(first, second, class_mode="general")
    reverse = guided_search(second, first, class_mode="general")
    assert forward.status == reverse.status == "found_h1"
    assert len(forward.solutions) == len(reverse.solutions)


def test_guided_incomplete_does_not_claim_no_solution() -> None:
    first = parse_newick("(((A,B),C),D);")
    second = parse_newick("(((B,C),D),A);")
    result = guided_search(first, second, class_mode="normal", beam_width=2)
    assert result.status in {"incomplete", "no_solution"}
    if result.status == "no_solution":
        assert result.stats.branches_pruned == 0
    else:
        assert result.stats.branches_pruned > 0
        assert result.optimal_h is None


def test_guided_rejects_invalid_options() -> None:
    first = parse_newick("(A,B);")
    second = parse_newick("(B,A);")
    try:
        guided_search(first, second, class_mode="invalid")
    except ValueError as exc:
        assert "class_mode" in str(exc)
    else:
        raise AssertionError("invalid class_mode accepted")

    try:
        guided_search(first, second, beam_width=0)
    except ValueError as exc:
        assert "beam_width" in str(exc)
    else:
        raise AssertionError("invalid beam_width accepted")
