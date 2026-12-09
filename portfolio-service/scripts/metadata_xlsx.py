#!/usr/bin/env python3
"""Parse 01-meta/metadata.xlsx (D30, contract metadata-xlsx-t13 §2) and render the course LaTeX sections.

Sheets are found by name and columns by header text (case/space/punctuation-insensitive); row order is free.
All problems are collected and raised together as MetadataError with messages naming sheet + cell.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from openpyxl import load_workbook

MAX_SO = 7
SO_STRENGTHS = {"S", "M", "W"}


class MetadataError(Exception):
    def __init__(self, errors: list[str]):
        super().__init__("; ".join(errors))
        self.errors = errors


@dataclass
class Metadata:
    info: dict[str, str]
    clos: list[tuple[str, str, dict[int, str]]]  # (CLO no., description, {SO number: S|M|W})
    so_numbers: list[int]  # SO columns present, ascending (gaps kept)
    instructors: list[str]
    topics: list[str]
    schedule: list[tuple[int, str]]
    materials: list[str]
    assessment: list[tuple[str, int]]
    criteria: list[tuple[str, str]] = field(default_factory=list)  # letter grades: (grade, ">= 85" | "Otherwise")
    norm_referenced: bool = False
    su: list[tuple[str, str]] = field(default_factory=list)  # S/U block
    grading_remarks: str = ""  # optional "Remarks on assessment" text (grading!B17)
    norm_grades: list[str] = field(default_factory=list)  # hybrid: A-F grades left blank, assigned by norm-referenced grading


def _key(text: object) -> str:
    return re.sub(r"[^a-z0-9>=]", "", str(text or "").lower())


def _text(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():  # 2301266.0 -> "2301266"
        return str(int(value))
    return str(value).strip()


def _col(idx: int) -> str:
    return chr(ord("A") + idx)  # sheets here never exceed column Z


def _cell(ws, row: int, idx: int) -> str:
    return f"{ws.title}!{_col(idx)}{row}"


def _as_int(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value) if float(value).is_integer() else None
    s = _text(value)
    return int(s) if re.fullmatch(r"\d+", s) else None


def _rows(ws) -> list[tuple[int, list]]:
    """(1-based row number, values) for every non-empty row."""
    out = []
    for n, row in enumerate(ws.iter_rows(values_only=True), start=1):
        if any(_text(v) for v in row):
            out.append((n, list(row)))
    return out


def _header_map(ws, errors: list[str], want: dict[str, str], prefix: tuple[str, ...] = ()) -> dict[str, int] | None:
    """Locate header columns in row 1. want maps logical name -> normalised header text."""
    header = next(ws.iter_rows(min_row=1, max_row=1, values_only=True), ())
    keys = [_key(v) for v in header]
    found: dict[str, int] = {}
    for name, hk in want.items():
        for i, k in enumerate(keys):
            if k == hk or (name in prefix and k.startswith(hk)):
                found[name] = i
                break
        else:
            errors.append(f"Sheet '{ws.title}': missing column header '{_header_label(hk)}' in row 1")
    return found if len(found) == len(want) else None


def _header_label(key: str) -> str:
    return {
        "clono": "CLO No.", "clodescription": "CLO Description", "courseinstructors": "Course Instructors",
        "topics": "Topics", "week": "Week", "topic": "Topic", "requiredtextbookormaterials": "Required Textbook or Materials",
        "assessmenttype": "Assessment Type", "percentage": "Percentage (Total 100%)",
    }.get(key, key)


def _single_column(ws, errors, header_key: str, required: bool) -> list[str]:
    cols = _header_map(ws, errors, {"v": header_key})
    if cols is None:
        return []
    items = [_text(r[cols["v"]]) for _n, r in _rows(ws)[1:] if cols["v"] < len(r) and _text(r[cols["v"]])]
    if required and not items:
        errors.append(f"Sheet '{ws.title}': at least one row is required")
    return items


def parse_metadata(path: Path) -> Metadata:
    errors: list[str] = []
    try:
        wb = load_workbook(path, data_only=True, read_only=False)
    except Exception as exc:
        raise MetadataError([f"Cannot read metadata.xlsx: {exc}"]) from exc
    sheets = {_key(ws.title): ws for ws in wb.worksheets}

    def sheet(name: str):
        ws = sheets.get(_key(name))
        if ws is None:
            errors.append(f"Missing sheet '{name}'")
        return ws

    # ---- course-info: col A field, col B value (row 1 = header)
    info: dict[str, str] = {}
    ws = sheet("course-info")
    if ws is not None:
        for _n, r in _rows(ws)[1:]:
            name = re.sub(r"\s+", "_", _text(r[0]).lower()) if r else ""
            if name:
                info[name] = _text(r[1]) if len(r) > 1 else ""
        for req in ("course_id", "course_credits", "required_or_elective", "course_description"):
            if not info.get(req):
                errors.append(f"Sheet 'course-info': field '{req}' is required (column B is empty or the row is missing)")

    # ---- CLO-SO
    clos: list[tuple[str, str, dict[int, str]]] = []
    so_numbers: list[int] = []
    ws = sheet("CLO-SO")
    if ws is not None:
        header = next(ws.iter_rows(min_row=1, max_row=1, values_only=True), ())
        keys = [_key(v) for v in header]
        no_i = keys.index("clono") if "clono" in keys else None
        desc_i = keys.index("clodescription") if "clodescription" in keys else None
        if no_i is None:
            errors.append("Sheet 'CLO-SO': missing column header 'CLO No.' in row 1")
        if desc_i is None:
            errors.append("Sheet 'CLO-SO': missing column header 'CLO Description' in row 1")
        so_cols: dict[int, int] = {}
        for i, k in enumerate(keys):
            m = re.fullmatch(r"so(\d+)", k)
            if not m:
                continue
            n = int(m.group(1))
            if n < 1 or n > MAX_SO:
                errors.append(f"{_cell(ws, 1, i)}: SO{n} is not allowed (SO1..SO{MAX_SO} only)")
            elif n in so_cols:
                errors.append(f"{_cell(ws, 1, i)}: duplicate column SO{n}")
            else:
                so_cols[n] = i
        if not so_cols and not any(e.startswith("Sheet 'CLO-SO': missing") for e in errors):
            errors.append("Sheet 'CLO-SO': at least one SO column (SO1..SO7) is required")
        so_numbers = sorted(so_cols)
        if no_i is not None and desc_i is not None:
            for n, r in _rows(ws)[1:]:
                r = r + [None] * (max(list(so_cols.values()) + [no_i, desc_i]) + 1 - len(r))
                if not _text(r[no_i]):
                    errors.append(f"{_cell(ws, n, no_i)}: CLO No. is empty")
                    continue
                marks: dict[int, str] = {}
                for so, i in so_cols.items():
                    v = _text(r[i])  # strict: upper case S/M/W only (same as main-service)
                    if not v:
                        continue
                    if v not in SO_STRENGTHS:
                        errors.append(f"{_cell(ws, n, i)}: '{_text(r[i])}' is not allowed (use S, M, W or leave empty)")
                    else:
                        marks[so] = v
                clos.append((_text(r[no_i]), _text(r[desc_i]), marks))
        if not clos and not errors:
            errors.append("Sheet 'CLO-SO': at least one CLO row is required")

    # ---- single-column lists
    instructors: list[str] = []
    ws = sheet("instructors")
    if ws is not None:
        instructors = _single_column(ws, errors, "courseinstructors", True)
    topics: list[str] = []
    ws = sheet("topics")
    if ws is not None:
        topics = _single_column(ws, errors, "topics", True)
    materials: list[str] = []
    ws = sheet("materials")
    if ws is not None:
        materials = _single_column(ws, errors, "requiredtextbookormaterials", False)

    # ---- schedule
    schedule: list[tuple[int, str]] = []
    ws = sheet("schedule")
    if ws is not None:
        cols = _header_map(ws, errors, {"week": "week", "topic": "topic"})
        if cols:
            for n, r in _rows(ws)[1:]:
                r = r + [None] * 2
                wk_raw, topic = r[cols["week"]], _text(r[cols["topic"]])
                if not _text(wk_raw) and not topic:
                    continue
                wk = _as_int(wk_raw)
                if wk is None or wk <= 0:
                    errors.append(f"{_cell(ws, n, cols['week'])}: Week must be a positive whole number (got '{_text(wk_raw)}')")
                elif topic:  # a week without a topic is skipped, like the old CSV flow
                    schedule.append((wk, topic))
            if not schedule and not any("Week must" in e for e in errors):
                errors.append("Sheet 'schedule': at least one Week/Topic row is required")
            schedule.sort(key=lambda x: x[0])

    # ---- assessment
    assessment: list[tuple[str, int]] = []
    ws = sheet("assessment")
    if ws is not None:
        cols = _header_map(ws, errors, {"type": "assessmenttype", "pct": "percentage"}, prefix=("pct",))
        if cols:
            for n, r in _rows(ws)[1:]:
                r = r + [None] * 2
                t, raw = _text(r[cols["type"]]), r[cols["pct"]]
                if not t and not _text(raw):
                    continue
                pct = _as_int(raw)
                if not t:
                    errors.append(f"{_cell(ws, n, cols['type'])}: Assessment Type is empty")
                elif pct is None or pct < 0:
                    errors.append(f"{_cell(ws, n, cols['pct'])}: percentage must be a whole number >= 0 (got '{_text(raw)}')")
                else:
                    assessment.append((t, pct))
            total = sum(p for _t, p in assessment)
            if not any("percentage must" in e for e in errors) and total != 100:
                errors.append(f"Sheet 'assessment': percentages must add up to 100 (they add up to {total})")

    # ---- grading
    criteria: list[tuple[str, str]] = []
    su: list[tuple[str, str]] = []
    norm = False
    norm_grades: list[str] = []
    remarks = ""
    ws = sheet("grading")
    if ws is not None:
        blocks: list[list[tuple[int, str, object]]] = []
        current: list[tuple[int, str, object]] | None = None
        for n, r in _rows(ws):
            r = r + [None] * 2
            a, b = _text(r[0]), r[1]
            ak = _key(a)
            if a.startswith("วิธีกรอกข้อมูล"):  # how-to block of the template: never a grade
                current = None
            elif ak.startswith("remarksonassessment"):  # optional free text, any method
                current = None
                remarks = _text(b)
            elif ak == "criteriareferencegrading":
                current = []
                blocks.append(current)
            elif ak == "normreferencedgrading":
                current = None
                v = _text(b).lower().replace(" ", "")  # the template ships the literal placeholder "Yes / No"
                if v in ("yes", "y", "true"):
                    norm = True
                elif v not in ("", "no", "n", "false", "yes/no"):
                    errors.append(f"{_cell(ws, n, 1)}: '{_text(b)}' is not allowed (use Yes or No)")
            elif current is not None and a:
                current.append((n, a, b))
        parsed: list[list[tuple[str, str]]] = []
        block_info: list[dict] = []
        for block in blocks[:2]:
            rows_out: list[tuple[str, str]] = []
            info_b = {"filled": [], "blank": [], "bad": False, "otherwise": False, "first": None, "gap": None}
            block_info.append(info_b)
            blank_before = None
            last_filled = max((j for j, b in enumerate(block) if _text(b[2])), default=-1)
            for i, (n, grade, raw) in enumerate(block):
                t = _text(raw)
                if not t:
                    info_b["blank"].append(grade)
                    if blank_before is None:
                        blank_before = grade
                    continue
                info_b["filled"].append(grade)
                if info_b["first"] is None:
                    info_b["first"] = _cell(ws, n, 1)
                if blank_before is not None and info_b["gap"] is None:
                    info_b["gap"] = (_cell(ws, n, 1), blank_before)
                if t.lower() == "otherwise":
                    info_b["otherwise"] = True
                    if i != last_filled:
                        info_b["bad"] = True
                        errors.append(f"{_cell(ws, n, 1)}: 'Otherwise' is only allowed on the last grade of a block")
                    rows_out.append((grade, "Otherwise"))
                    continue
                v = raw if isinstance(raw, (int, float)) and not isinstance(raw, bool) else None
                if v is None:
                    try:
                        v = float(t.replace(">=", "").strip())
                    except ValueError:
                        v = None
                if v is None or not 0 <= v <= 100:
                    info_b["bad"] = True
                    errors.append(f"{_cell(ws, n, 1)}: threshold must be a number from 0 to 100 or 'Otherwise' (got '{t}')")
                    continue
                rows_out.append((grade, f">= {int(v) if float(v).is_integer() else v}"))
            parsed.append(rows_out)
        criteria = parsed[0] if parsed else []
        su = parsed[1] if len(parsed) > 1 else []
        af = block_info[0] if block_info else None
        su_filled = bool(block_info[1]["filled"]) if len(block_info) > 1 else False
        af_filled = bool(af and af["filled"])
        if su_filled and (af_filled or norm):
            errors.append(
                "Sheet 'grading': S/U grading cannot be combined with A-F or norm-referenced grading; "
                "use 'Remarks on assessment' to explain a mixed rule"
            )
        elif af_filled:
            if not af["bad"]:
                complete = af["otherwise"] or not af["blank"]
                if not complete and not norm:
                    errors.append(
                        f"{af['first']}: the A-F grades are only partly filled; fill in the remaining grades or add 'Otherwise', "
                        "or set Norm-referenced grading = Yes so the rest are graded by norm"
                    )
                elif complete and norm:
                    errors.append(
                        "Sheet 'grading': Norm-referenced grading is Yes but the A-F grades are complete, so no grades are left "
                        "for norm-referenced grading; leave the lower grades blank or set Norm-referenced grading to No"
                    )
                elif not complete and af["gap"]:
                    cell, blank = af["gap"]
                    errors.append(
                        f"{cell}: with norm-referenced grading the filled A-F grades must be the top grades with no gaps "
                        f"(e.g. A, B), but {blank} is blank above it"
                    )
                elif not complete:
                    norm_grades = list(af["blank"])
        elif not norm and not su_filled and not any("threshold must" in e or "is not allowed" in e or "only allowed" in e for e in errors):
            errors.append("Sheet 'grading': fill at least one grading method (criteria-reference, norm-referenced or S/U)")

    if errors:
        raise MetadataError(errors)
    return Metadata(info, clos, so_numbers, instructors, topics, schedule, materials, assessment, criteria, norm, su, remarks, norm_grades)


# ----------------------------------------------------------------------------- course info + LaTeX


def semester_label(sem: str, year: str = "") -> str:
    name = "Summer" if sem == "3" else f"Semester {sem}"
    return f"{name} / {year}" if year else name


def resolve_course_info(meta: Metadata, course_info: dict | None, warn=lambda msg: None) -> dict[str, str]:
    """Merge payload-v3 course_info (the database wins) with xlsx values; warn on every fallback."""
    ci = {k: _text(v) for k, v in (course_info or {}).items()}
    if not course_info:
        warn("payload has no course_info: falling back to values from metadata.xlsx")
    out = {k: ci.get(k, "") for k in (
        "course_code", "course_name", "curriculum_name", "department_name", "school_name",
        "university_name", "semester_label", "prepared_by", "prepared_date",
    )}
    sheet_id = _text(meta.info.get("course_id"))
    if out["course_code"] and sheet_id and out["course_code"] != sheet_id:
        raise MetadataError([
            f"Sheet 'course-info': course_id '{sheet_id}' does not match the course code '{out['course_code']}' of this course"
        ])
    if not out["course_code"]:
        out["course_code"] = sheet_id
        warn("course_info.course_code missing: using course_id from metadata.xlsx")
    if not out["course_name"]:
        out["course_name"] = _text(meta.info.get("course_name")) or out["course_code"]
        warn("course_info.course_name missing: using course_name from metadata.xlsx")
    if not out["semester_label"]:
        sem = _text(meta.info.get("semester"))
        out["semester_label"] = semester_label(sem) if sem else ""
        warn("course_info.semester_label missing: using semester from metadata.xlsx")
    if not out["prepared_date"]:
        out["prepared_date"] = date.today().isoformat()
    return out


def tex_escape(text: str) -> str:
    out = str(text).strip()
    for k, v in {
        "\\": r"\textbackslash{}", "&": r"\&", "%": r"\%", "$": r"\$", "#": r"\#",
        "_": r"\_", "{": r"\{", "}": r"\}", "~": r"\textasciitilde{}", "^": r"\textasciicircum{}",
    }.items():
        out = out.replace(k, v)
    return out


def folder_name(code: str, name: str) -> str:
    return f"{code}-{'-'.join(name.split())}" if name else code


def build_meta_tex(meta: Metadata, ci: dict[str, str], course_folder: str) -> str:
    inst = meta.instructors
    short = inst[0] + (" et al." if len(inst) > 1 else "")  # footer has little room
    e = tex_escape
    return "\n".join([
        "% ===== Per-course metadata & build flags (generated from metadata.xlsx) =====",
        "",
        r"\newif\iffastcompile",
        r"\fastcompilefalse",
        "",
        rf"\newcommand{{\CourseName}}{{{e(ci['course_name'])}}}",
        rf"\newcommand{{\CourseCode}}{{{e(ci['course_code'])}}}",
        rf"\newcommand{{\CourseInstructors}}{{{e(', '.join(inst))}}}",
        rf"\newcommand{{\CourseInstructorsShort}}{{{e(short)}}}",
        rf"\newcommand{{\ProgramName}}{{{e(ci['curriculum_name'])}}}",
        rf"\newcommand{{\SchoolName}}{{{e(ci['school_name'])}}}",
        rf"\newcommand{{\UniversityName}}{{{e(ci['university_name'])}}}",
        rf"\newcommand{{\SemesterLabel}}{{{e(ci['semester_label'])}}}",
        "",
        rf"\newcommand{{\CourseRoot}}{{course_documents/{e(course_folder)}}}",
        r"\newcommand{\CoverImage}{cover.pdf}",
        "",
    ])


def _block(label: str, body: str) -> str:
    return f"\\vspace{{10pt}}\n\\noindent\\textbf{{{label}:}}\n\n\n{body}\n\n"


def _enum(label: str, items: list[str]) -> str:
    rendered = "\n".join(f"  \\item {tex_escape(i)}" for i in items)
    return f"\\FieldEnumBlock{{{label}}}{{%\n{rendered}\n}}"


def _org_lines(ci: dict[str, str]) -> list[str]:
    names = [tex_escape(ci[k]) for k in ("university_name", "school_name", "curriculum_name") if ci.get(k)]
    return [r"\begin{center}" + r"\par ".join(names) + r"\end{center}", ""] if names else []


def build_syllabus_tex(meta: Metadata, ci: dict[str, str]) -> str:
    e = tex_escape
    info = meta.info
    parts = [
        "% --- auto-generated from metadata.xlsx; do not edit by hand ---",
        r"\thispagestyle{fancy}",
        "",
        r"\begin{center}",
        r"  {\Large\bfseries Course Syllabus for ABET\par}",
        r"  \vspace{0.5em}",
        rf"  {{\large \textbf{{{e(ci['course_code'])}}} -- \textbf{{{e(ci['course_name'])}}}\par}}",
        r"\end{center}",
        "",
    ] + _org_lines(ci) + [
        _block("Required or Elective Course", e(info["required_or_elective"])),
        _block("Credits", e(info["course_credits"])),
        _block("Catalog Description", e(info["course_description"])),
        _block("Prerequisites", e(info.get("prerequisites") or "None")),
    ]
    for key, label in (("corequisites", "Corequisites"), ("concurrent", "Concurrent")):
        if info.get(key):
            parts.append(_block(label, e(info[key])))
    parts.append(r"\FieldBlock{Instructors}{" + r"\par ".join(e(i) for i in meta.instructors) + "}")
    if meta.materials:
        parts.append(_enum("Textbooks and other required material", meta.materials))
    parts.append(_enum("Course learning outcomes/expected performance criteria", [d for _n, d, _m in meta.clos]))
    parts.append(_enum("Topics covered", meta.topics))
    parts.append(build_mapping_table(meta))
    parts += [
        "",
        r"\vspace{0.6em}",
        rf"\noindent \textbf{{Prepared by:}} {e(ci['prepared_by'])} \hfill \textbf{{Date:}} {e(ci['prepared_date'])}",
        "",
    ]
    return "\n".join(parts)


def build_mapping_table(meta: Metadata) -> str:
    """CLO rows x SO columns (the SO columns are exactly the ones present in the sheet)."""
    n = len(meta.so_numbers)
    header = " & ".join(rf"\textbf{{SO{s}}}" for s in meta.so_numbers)
    lines = [
        r"\par\medskip",
        r"\noindent\textbf{Relationship of course learning outcomes to program student outcomes:}",
        r"\par\smallskip",
        r"\begingroup",
        r"  \centering\small",
        r"  \setlength{\tabcolsep}{6pt}",
        r"  \renewcommand{\arraystretch}{1.2}",
        rf"  \begin{{tabular}}{{|c|*{{{n}}}{{c|}}}}",
        r"    \hline",
        rf"    \textbf{{CLO}} & {header} \\ \hline",
    ]
    for no, _desc, marks in meta.clos:
        cells = " & ".join(marks.get(s, "-") for s in meta.so_numbers)
        lines.append(rf"    {tex_escape(no)} & {cells} \\ \hline")
    lines += [
        r"  \end{tabular}",
        r"\par\endgroup",
        r"\smallskip",
        r"{\small S -- Strong connection; M -- Medium connection; W -- Weak connection.}",
    ]
    return "\n".join(lines)


def build_schedule_tex(meta: Metadata) -> str:
    lines = [
        "% --- auto-generated from metadata.xlsx; do not edit by hand ---",
        r"\newpage",
        r"\renewcommand{\arraystretch}{1.3}",
        r"\setlength{\tabcolsep}{0pt}",
        "",
        r"\begin{center}",
        r"\begin{tabularx}{\textwidth}{@{} L{2.6cm} V @{}}",
    ]
    for week, topic in meta.schedule:
        lines.append(rf"\textbf{{Week {week}:}}  & {tex_escape(topic)} \\")
    lines += [r"\end{tabularx}", r"\end{center}", ""]
    return "\n".join(lines)


def _threshold_table(rows: list[tuple[str, str]]) -> list[str]:
    out = [r"\begin{tabular}{|c|c|}", r"\hline", r"\textbf{Grade} & \textbf{Score (\%)} \\ \hline"]
    for grade, cond in rows:
        out.append(rf"{tex_escape(grade)} & {tex_escape(cond)} \\ \hline")
    return out + [r"\end{tabular}\par"]


def _grade_range(grades: list[str]) -> str:
    """LaTeX-escaped 'C--F' (en dash) for several grades, 'D' for one."""
    first, last = tex_escape(grades[0]), tex_escape(grades[-1])
    return first if len(grades) == 1 else f"{first}--{last}"


def build_grading_tex(meta: Metadata) -> str:
    lines = [
        "% --- auto-generated from metadata.xlsx; do not edit by hand ---",
        r"\newpage",
        r"\renewcommand{\arraystretch}{1.3}",
        r"\setlength{\tabcolsep}{0pt}",
        "",
        r"\begin{center}",
        r"\vspace*{0.1\textheight}",
        r"{\large\bfseries Assessment\par}\medskip",
        r"\begin{tabularx}{0.6\textwidth}{@{} L{0.6\textwidth} r @{}}",
    ]
    for comp, pct in meta.assessment:
        lines.append(rf"\textbf{{{tex_escape(comp)}}} & \textcolor{{gray}}{{({pct}\%)}} \\")
    lines.append(r"\end{tabularx}\par")
    if meta.criteria:
        lines += [r"\bigskip", r"{\large\bfseries Criteria-reference grading\par}\medskip", r"\setlength{\tabcolsep}{8pt}"]
        lines += _threshold_table(meta.criteria)
    if meta.norm_referenced:
        lines += [r"\bigskip", r"{\large\bfseries Norm-referenced grading\par}\smallskip"]
        if meta.norm_grades:
            lines.append(f"Remaining grades ({_grade_range(meta.norm_grades)}) are assigned by norm-referenced grading." + r"\par")
        else:
            lines.append("Grades are assigned relative to the performance of the class.\\par")
    if meta.su:
        lines += [r"\bigskip", r"{\large\bfseries S/U grading\par}\medskip", r"\setlength{\tabcolsep}{8pt}"]
        lines += _threshold_table(meta.su)
    if meta.grading_remarks:
        lines += [
            r"\bigskip",
            r"{\large\bfseries Remarks\par}\smallskip",
            r"\begin{minipage}{0.7\textwidth}\raggedright",
            tex_escape(meta.grading_remarks),
            r"\end{minipage}\par",
        ]
    lines += [r"\vfill", r"\end{center}", ""]
    return "\n".join(lines)


def generate_tex_files(course_dir: Path, meta: Metadata, ci: dict[str, str], course_folder: str) -> list[str]:
    """Write the four generated .tex files into <course>/01-meta/ and return their paths."""
    out_dir = course_dir / "01-meta"
    files = {
        "course-meta.tex": build_meta_tex(meta, ci, course_folder),
        "syllabus-abet.tex": build_syllabus_tex(meta, ci),
        "course-schedule.tex": build_schedule_tex(meta),
        "course-grading.tex": build_grading_tex(meta),
    }
    paths = []
    for name, text in files.items():
        p = out_dir / name
        p.write_text(text, encoding="utf-8")
        paths.append(str(p))
    return paths
