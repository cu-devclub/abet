"""End-to-end build inside the portfolio-service container (no RabbitMQ / MinIO needed).

  docker run --rm -v <course-template>:/tpl:ro -v <out>:/out abet-dev-portfolio-service python tests/e2e_build.py

Builds the filled example (metadataExample.xlsx as metadata.xlsx, course 2301266) through worker.process_job,
then checks the failure paths (old layout, course id mismatch, missing course_info).
"""

import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import worker  # noqa: E402

TPL = Path("/tpl")
OUT = Path("/out")
COURSE_INFO = {
    "course_code": "2301266", "course_name": "Elementary Data Literacy DB", "curriculum_name": "B.Sc. Data Science",
    "department_name": "Mathematics", "school_name": "Faculty of Science", "university_name": "Chulalongkorn University",
    "semester": 1, "academic_year": 2026, "semester_label": "Semester 1 / 2026",
    "prepared_by": "tester@example.com", "prepared_date": "2026-11-23",
}


def make_zip(dest: Path, fill=True, old=False, minimal=False) -> Path:
    work = Path(tempfile.mkdtemp())
    top = work / "course-id-course-name"
    shutil.copytree(TPL / "course-id-course-name", top)
    if fill:
        shutil.copy2(TPL / "metadataExample.xlsx", top / "01-meta" / "metadata.xlsx")
    if minimal:  # D30a: only 01-meta + 90-grades/overall-grades.pdf
        for d in ("02-textbook", "10-lectures", "20-assignments", "30-quizzes", "40-exams"):
            shutil.rmtree(top / d)
    if old:
        shutil.rmtree(top / "01-meta")
        (top / "00-meta").mkdir()
        (top / "00-meta" / "instructor_course_identity_template.csv").write_text("course_code\n1\n")
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(work.rglob("*")):
            z.write(f, f.relative_to(work))
        for g in ("README_FIRST.txt", "INSTRUCTOR_GUIDE.md", "INSTRUCTOR_GUIDE.pdf"):
            z.write(TPL / g, g)
    return dest


def run(name, zip_path, course_info):
    payload = {"job_id": name, "program_name": "e2e-ay2026", "zip_path": str(zip_path), "output_dir": str(OUT / name),
               "delete_zip_on_completion": False}
    if course_info is not None:
        payload["course_info"] = course_info
    return worker.process_job(payload)


def text_of(pdf: Path) -> str:
    return subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True).stdout


def fails(name, zip_path, course_info, expect):
    try:
        run(name, zip_path, course_info)
    except Exception as exc:
        assert expect in str(exc), f"{name}: expected '{expect}' in error, got: {str(exc)[:500]}"
        print(f"OK  {name}: failed as expected ({expect})")
        return
    raise AssertionError(f"{name}: build unexpectedly succeeded")


tmp = Path(tempfile.mkdtemp())
res = run("good", make_zip(tmp / "good.zip"), COURSE_INFO)
pdf = Path(res["exported_pdfs"][0])
txt = text_of(pdf)
for needle in ["Elementary Data Literacy DB", "Semester 1 / 2026", "Faculty of Science", "Chulalongkorn University",
               "SO5", "Criteria-reference grading", ">= 85", "Otherwise", "Week 17", "Prepared by", "tester@example.com"]:
    assert needle in txt, f"missing in PDF text: {needle}"
assert "SO6" not in txt
pages = int(subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True).stdout.split("Pages:")[1].split()[0])
print(f"OK  good build: {pdf.name}, {pages} pages")

res = run("nocourseinfo", make_zip(tmp / "nci.zip"), None)  # worker must still run, xlsx values used
assert "Elementary Data Literacy" in text_of(Path(res["exported_pdfs"][0]))
print("OK  build without course_info (xlsx fallback)")

res = run("minimal", make_zip(tmp / "min.zip", minimal=True), COURSE_INFO)
mtxt = text_of(Path(res["exported_pdfs"][0]))
assert "Lecture Slides" not in mtxt and "Course Textbook" not in mtxt and "Overall Course Grades" in mtxt
print("OK  minimal build (01-meta + 90-grades only)")

fails("old-layout", make_zip(tmp / "old.zip", old=True), COURSE_INFO, "Old course folder format")
fails("blank-template", make_zip(tmp / "blank.zip", fill=False), COURSE_INFO, "required")
fails("id-mismatch", make_zip(tmp / "mm.zip"), {**COURSE_INFO, "course_code": "2301999"}, "does not match the course code")
print("ALL E2E OK")
