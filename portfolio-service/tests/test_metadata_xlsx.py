"""Unit tests for scripts/metadata_xlsx.py (rules of contract metadata-xlsx-t13 §2). Run: pytest tests/"""

import sys
from pathlib import Path

import pytest
from openpyxl import Workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from metadata_xlsx import MetadataError, build_grading_tex, build_syllabus_tex, parse_metadata, resolve_course_info  # noqa: E402

INFO = [("Fileld", "Value"), ("course_id", 2301266.0), ("course_name", "Elementary Data Literacy"),
        ("course_credits", 3.0), ("semester", 1.0), ("required_or_elective", "Required"),
        ("course_description", "Data."), ("prerequisites", "None")]
GRADING = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("B", 70.0), ("F", "Otherwise"),
           (None, None), ("Norm-referenced grading", "Yes / No")]


def make(tmp_path, *, clo=None, schedule=None, assessment=None, grading=None, info=None, drop=()):
    clo = clo or [("CLO No.", "CLO Description", "SO1", "SO2"), ("CLO1", "x", "S", None), ("CLO2", "y", None, "W")]
    sheets = {
        "folder-structure": [],
        "course-info": info or INFO,
        "CLO-SO": clo,
        "instructors": [("Course Instructors",), ("Dr A",), ("Dr B",)],
        "topics": [("Topics",), ("T1",)],
        "schedule": schedule or [("Week", "Topic"), (2.0, "Two"), (1.0, "One")],
        "materials": [("Required Textbook or Materials",)],
        "assessment": assessment or [("Assessment Type", "Percentage (Total 100%)"), ("Midterm", 40.0), ("Final", 60.0)],
        "grading": grading or GRADING,
    }
    wb = Workbook()
    wb.remove(wb.active)
    for name, rows in sheets.items():
        if name in drop:
            continue
        ws = wb.create_sheet(name)
        for r in rows:
            ws.append(list(r))
    p = tmp_path / "metadata.xlsx"
    wb.save(p)
    return p


def errors_of(path):
    with pytest.raises(MetadataError) as e:
        parse_metadata(path)
    return " | ".join(e.value.errors)


def so_clo(n_so, gap=None):
    nums = gap or list(range(1, n_so + 1))
    return [("CLO No.", "CLO Description", *[f"SO{i}" for i in nums]), ("CLO1", "x", "S", *[None] * (len(nums) - 1))]


def test_valid_minimal(tmp_path):
    m = parse_metadata(make(tmp_path))
    assert m.info["course_id"] == "2301266" and m.info["course_credits"] == "3"
    assert m.so_numbers == [1, 2] and m.clos[1][2] == {2: "W"}
    assert m.schedule == [(1, "One"), (2, "Two")]  # rows reordered, 2.0 accepted
    assert m.criteria == [("A", ">= 85"), ("B", ">= 70"), ("F", "Otherwise")]
    assert m.materials == []


@pytest.mark.parametrize("n", [5, 7])
def test_dynamic_so_count(tmp_path, n):
    m = parse_metadata(make(tmp_path, clo=so_clo(n)))
    assert m.so_numbers == list(range(1, n + 1))
    assert f"SO{n}" in build_syllabus_tex(m, resolve_course_info(m, None))


def test_so_gap_kept(tmp_path):
    m = parse_metadata(make(tmp_path, clo=so_clo(0, gap=[1, 2, 4])))
    assert m.so_numbers == [1, 2, 4]
    tex = build_syllabus_tex(m, resolve_course_info(m, None))
    assert "SO4" in tex and "SO3" not in tex


def test_so_out_of_order_is_sorted(tmp_path):
    assert parse_metadata(make(tmp_path, clo=so_clo(0, gap=[3, 1]))).so_numbers == [1, 3]


def test_duplicate_so(tmp_path):
    assert "duplicate column SO2" in errors_of(make(tmp_path, clo=so_clo(0, gap=[1, 2, 2])))


def test_so_above_7(tmp_path):
    assert "CLO-SO!C1: SO8 is not allowed" in errors_of(make(tmp_path, clo=so_clo(0, gap=[8])))


def test_no_so_column(tmp_path):
    assert "at least one SO column" in errors_of(make(tmp_path, clo=[("CLO No.", "CLO Description"), ("CLO1", "x")]))


def test_bad_so_cell(tmp_path):
    clo = [("CLO No.", "CLO Description", "SO1"), ("CLO1", "x", "X")]
    assert "CLO-SO!C2" in errors_of(make(tmp_path, clo=clo))


def test_so_cell_lowercase_rejected(tmp_path):
    clo = [("CLO No.", "CLO Description", "SO1"), ("CLO1", "x", "m")]
    assert "CLO-SO!C2" in errors_of(make(tmp_path, clo=clo))


def test_no_clo_rows(tmp_path):
    assert "at least one CLO" in errors_of(make(tmp_path, clo=[("CLO No.", "CLO Description", "SO1")]))


def test_headers_case_and_space_insensitive(tmp_path):
    clo = [("clo no", "clo  description", "so 1"), ("CLO1", "x", "S")]
    assert parse_metadata(make(tmp_path, clo=clo)).so_numbers == [1]


def test_week_must_be_positive_integer(tmp_path):
    for bad in (0, 1.5, "abc", -1):
        assert "schedule!A2" in errors_of(make(tmp_path, schedule=[("Week", "Topic"), (bad, "x")]))


def test_week_int_string_ok(tmp_path):
    assert parse_metadata(make(tmp_path, schedule=[("Week", "Topic"), ("3", "x")])).schedule == [(3, "x")]


def test_schedule_needs_a_row(tmp_path):
    assert "schedule" in errors_of(make(tmp_path, schedule=[("Week", "Topic")]))


def test_assessment_sum_must_be_100(tmp_path):
    rows = [("Assessment Type", "Percentage (Total 100%)"), ("Midterm", 40.0), ("Final", 50.0)]
    assert "add up to 100 (they add up to 90)" in errors_of(make(tmp_path, assessment=rows))


def test_assessment_must_be_integer(tmp_path):
    rows = [("Assessment Type", "Percentage (Total 100%)"), ("Midterm", 33.5), ("Final", 66.5)]
    assert "assessment!B2" in errors_of(make(tmp_path, assessment=rows))


SU_BLOCK = [("Criteria-reference grading", ">= Threshold"), ("S", 70.0), ("U", "Otherwise")]
CRIT_BLOCK = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("B", 70.0), ("F", "Otherwise")]
HYBRID_BLOCK = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("B", 75.0), ("C", None), ("D", None), ("F", None)]
EMPTY_SU = [("Criteria-reference grading", ">= Threshold"), ("S", None), ("U", None)]
REMARK = ("Remarks on assessment (if any)", "A requires at least 80. Below 40 is F. \u0e17\u0e14\u0e2a\u0e2d\u0e1a & 50%")
HOWTO = [("\u0e27\u0e34\u0e18\u0e35\u0e01\u0e23\u0e2d\u0e01\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25: ", None), (None, "(x) fill rows 2-8")]


def sheet_grading(crit=None, norm=None, su=None, tail=()):
    """One sheet in the shipped layout: criteria rows 1-9, norm row 11, S/U rows 13-15, remarks row 17."""
    rows = list(crit or [("Criteria-reference grading", ">= Threshold")] + [(g, None) for g in ("A", "B+", "B", "C+", "C", "D+", "D")] + [("F", None)])
    rows += [(None, None), ("Norm-referenced grading", norm), (None, None)]
    rows += list(su or EMPTY_SU)
    return rows + list(tail)


def test_grading_single_method_ok(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(crit=CRIT_BLOCK)))
    assert m.criteria and not m.norm_referenced and not m.su and m.grading_remarks == ""
    m = parse_metadata(make(tmp_path, grading=sheet_grading(su=SU_BLOCK)))
    assert m.su == [("S", ">= 70"), ("U", "Otherwise")] and not m.criteria
    tex = build_grading_tex(m)
    assert ">= 70" in tex and "Otherwise" in tex and "Remarks" not in tex


def test_grading_old_yes_no_placeholder_still_ok(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(crit=CRIT_BLOCK, norm="Yes / No")))
    assert m.criteria and not m.norm_referenced


@pytest.mark.parametrize("kw", [
    dict(crit=CRIT_BLOCK, su=SU_BLOCK),
    dict(norm="Yes", su=SU_BLOCK),
    dict(crit=CRIT_BLOCK, norm="Yes", su=SU_BLOCK),
    dict(crit=HYBRID_BLOCK, norm="Yes", su=SU_BLOCK),
    dict(crit=HYBRID_BLOCK, su=SU_BLOCK),
])
def test_grading_su_is_exclusive(tmp_path, kw):
    assert "S/U grading cannot be combined" in errors_of(make(tmp_path, grading=sheet_grading(**kw)))


def test_grading_hybrid_ok(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(crit=HYBRID_BLOCK, norm="Yes")))
    assert m.criteria == [("A", ">= 85"), ("B", ">= 75")] and m.norm_referenced and m.norm_grades == ["C", "D", "F"]
    tex = build_grading_tex(m)
    assert ">= 85" in tex and "Remaining grades (C--F) are assigned by norm-referenced grading." in tex


def test_grading_hybrid_single_remaining_grade(tmp_path):
    crit = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("B", 75.0), ("F", None)]
    m = parse_metadata(make(tmp_path, grading=sheet_grading(crit=crit, norm="Yes")))
    assert m.norm_grades == ["F"] and "Remaining grades (F) are" in build_grading_tex(m)


def test_grading_every_row_filled_is_complete(tmp_path):
    crit = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("F", 0.0)]
    m = parse_metadata(make(tmp_path, grading=sheet_grading(crit=crit)))
    assert m.criteria == [("A", ">= 85"), ("F", ">= 0")] and m.norm_grades == []
    assert "no grades are left" in errors_of(make(tmp_path, grading=sheet_grading(crit=crit, norm="Yes")))


@pytest.mark.parametrize("norm", [None, "No", "Yes / No"])
def test_grading_partial_without_norm_error(tmp_path, norm):
    msg = errors_of(make(tmp_path, grading=sheet_grading(crit=HYBRID_BLOCK, norm=norm)))
    assert "only partly filled" in msg and "Norm-referenced grading = Yes" in msg and "grading!B2" in msg


def test_grading_complete_with_norm_error(tmp_path):
    msg = errors_of(make(tmp_path, grading=sheet_grading(crit=CRIT_BLOCK, norm="Yes")))
    assert "no grades are left for norm-referenced grading" in msg


def test_grading_hybrid_gap_error(tmp_path):
    gap = [("Criteria-reference grading", ">= Threshold"), ("A", 85.0), ("B", None), ("C", None), ("D", 50.0), ("F", None)]
    msg = errors_of(make(tmp_path, grading=sheet_grading(crit=gap, norm="Yes")))
    assert "grading!B5" in msg and "top grades with no gaps" in msg and "B is blank above it" in msg


def test_grading_remark_is_parsed_and_printed(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(norm="Yes", tail=[(None, None), REMARK])))
    assert m.norm_referenced and m.grading_remarks == REMARK[1]
    tex = build_grading_tex(m)
    assert "Remarks" in tex and "A requires at least 80" in tex and r"\&" in tex and r"50\%" in tex


def test_grading_remark_not_read_as_threshold_after_su(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(su=SU_BLOCK, tail=[(None, None), REMARK])))
    assert m.su == [("S", ">= 70"), ("U", "Otherwise")] and m.grading_remarks == REMARK[1]


def test_grading_remark_label_variants(tmp_path):
    label = "Remarks on assessment  (if any)"  # double space, as in the example file
    m = parse_metadata(make(tmp_path, grading=sheet_grading(norm="yes", tail=[(label, "r")])))
    assert m.grading_remarks == "r"


def test_grading_remark_only_is_error(tmp_path):
    assert "at least one grading method" in errors_of(make(tmp_path, grading=sheet_grading(tail=[(None, None), REMARK])))


def test_grading_howto_rows_ignored(tmp_path):
    m = parse_metadata(make(tmp_path, grading=sheet_grading(su=SU_BLOCK, tail=[(None, None), REMARK, (None, None), (None, None)] + HOWTO)))
    assert m.su and m.grading_remarks == REMARK[1]


def test_grading_norm_only(tmp_path):
    grading = [("Criteria-reference grading", ">= Threshold"), ("A", None), ("Norm-referenced grading", "Yes")]
    m = parse_metadata(make(tmp_path, grading=grading))
    assert m.norm_referenced and m.criteria == []


def test_grading_norm_invalid_value(tmp_path):
    assert "is not allowed" in errors_of(make(tmp_path, grading=sheet_grading(norm="maybe")))


def test_grading_nothing_filled(tmp_path):
    grading = [("Criteria-reference grading", ">= Threshold"), ("A", None), ("Norm-referenced grading", "Yes / No")]
    assert "at least one grading method" in errors_of(make(tmp_path, grading=grading))


def test_grading_bad_threshold(tmp_path):
    grading = [("Criteria-reference grading", ">= Threshold"), ("A", 150.0)]
    assert "grading!B2" in errors_of(make(tmp_path, grading=grading))


def test_missing_sheet_and_required_fields(tmp_path):
    msg = errors_of(make(tmp_path, drop=("topics",), info=[("Fileld", "Value"), ("course_id", 1.0)]))
    assert "Missing sheet 'topics'" in msg and "'course_credits' is required" in msg


def test_course_id_mismatch(tmp_path):
    m = parse_metadata(make(tmp_path))
    with pytest.raises(MetadataError, match="does not match the course code '2301999'"):
        resolve_course_info(m, {"course_code": "2301999"})


def test_course_info_db_wins_and_missing_falls_back(tmp_path):
    m = parse_metadata(make(tmp_path))
    warnings = []
    ci = resolve_course_info(m, {"course_code": "2301266", "course_name": "DB Name", "semester_label": "Summer / 2026"}, warnings.append)
    assert ci["course_name"] == "DB Name" and ci["semester_label"] == "Summer / 2026" and ci["university_name"] == ""
    ci = resolve_course_info(m, None, warnings.append)  # no course_info at all
    assert ci["course_name"] == "Elementary Data Literacy" and ci["course_code"] == "2301266"
    assert any("no course_info" in w for w in warnings)
