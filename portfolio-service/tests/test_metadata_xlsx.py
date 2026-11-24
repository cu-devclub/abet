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


def test_grading_blocks(tmp_path):
    grading = GRADING + [(None, None), ("Criteria-reference grading", ">= Threshold"), ("S", 70.0), ("U", "Otherwise")]
    m = parse_metadata(make(tmp_path, grading=grading))
    assert m.su == [("S", ">= 70"), ("U", "Otherwise")] and m.norm_referenced is False
    tex = build_grading_tex(m)
    assert ">= 85" in tex and ">= 70" in tex and "Otherwise" in tex


def test_grading_norm_only(tmp_path):
    grading = [("Criteria-reference grading", ">= Threshold"), ("A", None), ("Norm-referenced grading", "Yes")]
    m = parse_metadata(make(tmp_path, grading=grading))
    assert m.norm_referenced and m.criteria == []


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
