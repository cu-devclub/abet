package validation_test

import (
	"strings"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"

	"abet/main-service/internal/core/domain"
)

var _ = Describe("metadata.xlsx", func() {
	var fx pkg
	BeforeEach(func() { fx = loadFixture() })

	// errs runs the package with an edited workbook and returns the error issues.
	errs := func(edit func(b *book)) []domain.Issue {
		return errorsOf(run(fx.clone().withBook(edit), courseCode))
	}
	soHeader := func(n ...string) row {
		r := row{"CLO No.", "CLO Description"}
		for _, s := range n {
			r = append(r, s)
		}
		return r
	}

	Describe("package level", func() {
		It("accepts the valid workbook, with numeric course ids like 1234567.0", func() {
			Expect(run(fx, courseCode)).To(BeEmpty())
		})
		It("rejects a file that is not an xlsx", func() {
			issues := run(fx.clone().with(metadata, "not a workbook"), courseCode)
			Expect(codes(issues)).To(ConsistOf("XLSX_UNREADABLE"))
		})
		It("rejects the old CSV layout with a single error", func() {
			p := fx.clone().with("00-meta/instructor_course_identity_template.csv", "a\n").with("01-syllabus/x.csv", "a\n")
			issues := run(p, courseCode)
			Expect(codes(issues)).To(ConsistOf("OLD_PACKAGE_FORMAT"))
			Expect(issues[0].Title).To(ContainSubstring("Old package format"))
			Expect(issues[0].Title).To(ContainSubstring("download the new template"))
		})
		It("rejects the old layout even inside a wrapper folder and without the new folders", func() {
			p := pkg{"course/00-meta/a.csv": []byte("a"), "course/03-schedule/b.csv": []byte("b")}
			Expect(codes(run(p, courseCode))).To(ConsistOf("OLD_PACKAGE_FORMAT"))
		})
		It("finds sheets by name regardless of case, spaces and order", func() {
			Expect(errs(func(b *book) {
				b.set("Course Info", b.sheets["course-info"]...).drop("course-info")
				b.set("clo so", b.sheets["CLO-SO"]...).drop("CLO-SO")
			})).To(BeEmpty())
		})
		It("names the missing sheet", func() {
			issues := errs(func(b *book) { b.drop("assessment") })
			Expect(titles(issues)).To(ConsistOf("Sheet 'assessment' is missing in " + metadata))
			Expect(issues[0].Code).To(Equal("XLSX_SHEET_MISSING"))
			Expect(issues[0].Stage).To(Equal(domain.StageCSV))
		})
		It("does not need the materials sheet to be filled", func() {
			Expect(errs(func(b *book) { b.set("materials", row{"Required Textbook or Materials"}) })).To(BeEmpty())
		})
	})

	Describe("course-info", func() {
		It("COURSE_ID_MISMATCH names the cell", func() {
			issues := run(fx.clone().withBook(func(b *book) {
				b.sheets["course-info"][1][1] = "7654321"
			}), courseCode)
			Expect(titles(issues)).To(ConsistOf("course-info!B2: course_id 7654321 does not match course 1234567"))
			Expect(issues[0].Code).To(Equal("COURSE_ID_MISMATCH"))
		})
		It("accepts the id as text or float and without an expected code", func() {
			Expect(errs(func(b *book) { b.sheets["course-info"][1][1] = " 1234567.0 " })).To(BeEmpty())
			Expect(run(fx.clone().withBook(func(b *book) { b.sheets["course-info"][1][1] = "anything" }), "")).To(BeEmpty())
		})
		It("requires course_id, credits, required_or_elective and description", func() {
			for i, key := range []string{"course_id", "course_credits", "required_or_elective", "course_description"} {
				rowIdx := []int{1, 3, 5, 6}[i]
				issues := errs(func(b *book) { b.sheets["course-info"][rowIdx][1] = nil })
				Expect(codes(issues)).To(ConsistOf("XLSX_FIELD_EMPTY"), key)
				Expect(issues[0].Title).To(HavePrefix("course-info!B"), key)
				Expect(issues[0].Title).To(ContainSubstring(key))
			}
		})
		It("reports a missing field row", func() {
			issues := errs(func(b *book) {
				rows := b.sheets["course-info"]
				b.sheets["course-info"] = append(append([][]any{}, rows[:3]...), rows[4:]...) // drop course_credits
			})
			Expect(titles(issues)).To(ConsistOf("Sheet 'course-info': required field 'course_credits' is missing (column A)"))
		})
		It("treats course_name, semester and the rest as optional", func() {
			Expect(errs(func(b *book) {
				b.sheets["course-info"][2][1] = nil
				b.sheets["course-info"][4][1] = nil
				b.sheets["course-info"][7][1] = nil
			})).To(BeEmpty())
		})
	})

	Describe("CLO-SO (dynamic SO columns)", func() {
		clo := func(h row, rows ...row) func(b *book) {
			return func(b *book) { b.set("CLO-SO", append([][]any{h}, rows...)...) }
		}
		It("accepts 5 SO columns (the valid workbook)", func() {
			Expect(errs(nil)).To(BeEmpty())
		})
		It("accepts all 7 SO columns", func() {
			Expect(errs(clo(soHeader("SO1", "SO2", "SO3", "SO4", "SO5", "SO6", "SO7"), row{"CLO1", "x", "S", nil, nil, nil, nil, nil, "W"}))).To(BeEmpty())
		})
		It("accepts a gap (SO1, SO2, SO4), any order, any case", func() {
			Expect(errs(clo(soHeader("so4", "SO1", " SO2 "), row{"CLO1", "x", "M", "S", "W"}))).To(BeEmpty())
		})
		It("accepts a single SO column and ignores notes columns", func() {
			Expect(errs(clo(row{"CLO No.", "CLO Description", "SO3", "Notes (ไทย)"}, row{"CLO1", "x", "S", "หมายเหตุ"}))).To(BeEmpty())
		})
		It("rejects a duplicate SO", func() {
			issues := errs(clo(soHeader("SO1", "SO2", "SO1"), row{"CLO1", "x", "S"}))
			Expect(titles(issues)).To(ConsistOf("CLO-SO!E1: duplicate column SO1"))
			Expect(issues[0].Code).To(Equal("SO_COLUMN_INVALID"))
		})
		It("rejects SO8 and SO0", func() {
			issues := errs(clo(soHeader("SO1", "SO8", "SO0"), row{"CLO1", "x", "S"}))
			Expect(codes(issues)).To(ConsistOf("SO_COLUMN_INVALID", "SO_COLUMN_INVALID"))
			Expect(issues[0].Title).To(HavePrefix("CLO-SO!D1: 'SO8'"))
		})
		It("rejects a sheet without any SO column", func() {
			issues := errs(clo(soHeader(), row{"CLO1", "x"}))
			Expect(codes(issues)).To(ConsistOf("SO_COLUMN_INVALID"))
		})
		It("rejects a bad cell value and names it", func() {
			issues := errs(clo(soHeader("SO1", "SO2"), row{"CLO1", "x", "S", "X"}, row{"CLO2", "x", "s"}))
			Expect(titles(issues)).To(ConsistOf(
				"CLO-SO!D2: 'X' is not allowed in SO2 (use S, M, W or leave empty)",
				"CLO-SO!C3: 's' is not allowed in SO1 (use S, M, W or leave empty)"))
			Expect(issues[0].Code).To(Equal("SO_CELL_INVALID"))
		})
		It("requires at least one CLO row", func() {
			Expect(codes(errs(clo(soHeader("SO1"))))).To(ConsistOf("LIST_EMPTY"))
		})
		It("requires the CLO headers", func() {
			Expect(codes(errs(clo(row{"No", "Description", "SO1"}, row{"CLO1", "x", "S"})))).To(ConsistOf("XLSX_COLUMN_MISSING"))
			Expect(codes(errs(clo(row{"CLO No.", "SO1"}, row{"CLO1", "S"})))).To(ConsistOf("XLSX_COLUMN_MISSING"))
		})
		It("flags a row with outcomes but no CLO number and skips blank rows", func() {
			issues := errs(clo(soHeader("SO1"), row{"CLO1", "x", "S"}, row{}, row{nil, "orphan", "M"}))
			Expect(titles(issues)).To(ConsistOf("CLO-SO!A4: 'CLO No.' is required"))
		})
	})

	Describe("instructors and topics", func() {
		It("require at least one entry", func() {
			Expect(codes(errs(func(b *book) { b.set("instructors", row{"Course Instructors"}, row{}) }))).To(ConsistOf("LIST_EMPTY"))
			Expect(codes(errs(func(b *book) { b.set("topics", row{"Topics"}) }))).To(ConsistOf("LIST_EMPTY"))
		})
		It("require the header", func() {
			Expect(codes(errs(func(b *book) { b.set("topics", row{"Subjects"}, row{"x"}) }))).To(ConsistOf("XLSX_COLUMN_MISSING"))
		})
	})

	Describe("schedule", func() {
		sched := func(rows ...row) func(b *book) {
			return func(b *book) { b.set("schedule", append([][]any{{"Week", "Topic", "note"}}, rows...)...) }
		}
		It("accepts 2.0, repeated weeks and a notes column", func() {
			Expect(errs(sched(row{"2.0", "a"}, row{float64(2), "a"}, row{float64(3), "b", "note"}))).To(BeEmpty())
		})
		It("rejects a non-integer, text or fractional week with the cell", func() {
			issues := errs(sched(row{"Week 1", "a"}, row{float64(1.5), "b"}, row{float64(2), "ok"}))
			Expect(titles(issues)).To(ConsistOf(
				"schedule!A2: invalid week 'Week 1' (use a whole number such as 1, 2)",
				"schedule!A3: invalid week '1.5' (use a whole number such as 1, 2)"))
			Expect(issues[0].Code).To(Equal("SCHEDULE_WEEK_INVALID"))
		})
		It("rejects zero and negative weeks", func() {
			Expect(titles(errs(sched(row{float64(0), "a"}, row{float64(-1), "b"}, row{float64(1), "c"})))).To(ConsistOf(
				"schedule!A2: week must be greater than 0", "schedule!A3: week must be greater than 0"))
		})
		It("requires a week when a topic is given", func() {
			Expect(titles(errs(sched(row{nil, "orphan"}, row{float64(1), "a"})))).To(ConsistOf("schedule!A2: week is required when a topic is given"))
		})
		It("requires at least one row", func() {
			Expect(codes(errs(sched()))).To(ConsistOf("SCHEDULE_EMPTY"))
			Expect(codes(errs(sched(row{float64(1)})))).To(ConsistOf("SCHEDULE_EMPTY"))
		})
		It("requires the headers", func() {
			Expect(codes(errs(func(b *book) { b.set("schedule", row{"Week"}, row{float64(1)}) }))).To(ConsistOf("XLSX_COLUMN_MISSING"))
		})
	})

	Describe("assessment", func() {
		assess := func(rows ...row) func(b *book) {
			return func(b *book) { b.set("assessment", append([][]any{{"Assessment Type", "Percentage (Total 100%)"}}, rows...)...) }
		}
		It("accepts rows that sum to 100 in any number", func() {
			Expect(errs(assess(row{"A", "50.0"}, row{"B", float64(25)}, row{"C", float64(25)}))).To(BeEmpty())
			Expect(errs(assess(row{"All", float64(100)}))).To(BeEmpty())
		})
		It("rejects a sum other than 100 and states it", func() {
			issues := errs(assess(row{"A", float64(50)}, row{"B", float64(40)}))
			Expect(titles(issues)).To(ConsistOf("Sheet 'assessment': percentages add up to 90, they must total 100"))
			Expect(issues[0].Code).To(Equal("ASSESSMENT_SUM"))
		})
		It("rejects non-integer and negative percentages with the cell", func() {
			issues := errs(assess(row{"A", "12.5"}, row{"B", "15%"}, row{"C", float64(-5)}))
			Expect(titles(issues)).To(ConsistOf(
				"assessment!B2: percentage '12.5' must be a whole number >= 0",
				"assessment!B3: percentage '15%' must be a whole number >= 0",
				"assessment!B4: percentage '-5' must be a whole number >= 0"))
		})
		It("rejects a half-filled row and an empty table", func() {
			Expect(titles(errs(assess(row{"A", float64(100)}, row{"B"})))).To(ConsistOf(
				"assessment!B3: both assessment type and percentage are required"))
			Expect(codes(errs(assess()))).To(ConsistOf("ASSESSMENT_INVALID"))
		})
	})

	Describe("grading", func() {
		grading := func(rows ...row) func(b *book) {
			return func(b *book) { b.set("grading", rows...) }
		}
		crit := row{"Criteria-reference grading", ">= Threshold"}
		It("accepts criteria only, norm-referenced Yes only, S/U only, or a hybrid", func() {
			Expect(errs(grading(crit, row{"A", float64(80)}, row{"F", "Otherwise"}))).To(BeEmpty())
			Expect(errs(grading(crit, row{"A", float64(80)}, row{"B", float64(70)}, row{"C", float64(60)}))).To(BeEmpty()) // every row filled
			Expect(errs(grading(crit, row{"A"}, row{"F"}, row{}, row{"Norm-referenced grading", "Yes"}))).To(BeEmpty())
			Expect(errs(grading(crit, row{"A"}, row{}, row{"Norm-referenced grading", "Yes / No"}, row{}, crit, row{"S", float64(70)}, row{"U", "Otherwise"}))).To(BeEmpty())
			// hybrid: top grades filled, the rest by norm
			Expect(errs(grading(crit, row{"A", float64(85)}, row{"B", float64(75)}, row{"C"}, row{"D"}, row{"F"}, row{}, row{"Norm-referenced grading", "Yes"}))).To(BeEmpty())
			Expect(errs(grading(crit, row{"A", float64(85)}, row{"B"}, row{"C"}, row{}, row{"Norm-referenced grading", "Yes"}, row{}, crit, row{"S"}, row{"U"}))).To(BeEmpty())
		})
		It("rejects a partial A-F block without norm-referenced Yes", func() {
			issues := errs(grading(crit, row{"A", float64(85)}, row{"B", float64(75)}, row{"C"}, row{}, row{"Norm-referenced grading"}))
			Expect(codes(issues)).To(ConsistOf("GRADING_INCOMPLETE"))
			Expect(issues[0].Location).To(Equal("grading!B2"))
			Expect(issues[0].Title).To(ContainSubstring("Norm-referenced grading = Yes"))
			Expect(codes(errs(grading(crit, row{"A", float64(85)}, row{"B"}, row{}, row{"Norm-referenced grading", "No"})))).To(ConsistOf("GRADING_INCOMPLETE"))
		})
		It("rejects a complete A-F block with norm-referenced Yes", func() {
			issues := errs(grading(crit, row{"A", float64(80)}, row{"F", "Otherwise"}, row{}, row{"Norm-referenced grading", "Yes"}))
			Expect(codes(issues)).To(ConsistOf("GRADING_NORM_UNUSED"))
			Expect(issues[0].Location).To(Equal("grading!B5"))
			Expect(issues[0].Title).To(ContainSubstring("no grades are left"))
			Expect(codes(errs(grading(crit, row{"A", float64(80)}, row{"B", float64(70)}, row{}, row{"Norm-referenced grading", "Yes"})))).To(ConsistOf("GRADING_NORM_UNUSED"))
		})
		It("requires the filled grades of a hybrid to be the top grades without gaps", func() {
			issues := errs(grading(crit, row{"A", float64(85)}, row{"B"}, row{"C"}, row{"D", float64(50)}, row{"F"}, row{}, row{"Norm-referenced grading", "Yes"}))
			Expect(codes(issues)).To(ConsistOf("GRADING_INVALID"))
			Expect(titles(issues)).To(ConsistOf("grading!B5: with norm-referenced grading the filled A-F grades must be the top grades with no gaps (e.g. A, B), but B is blank above it"))
			Expect(codes(errs(grading(crit, row{"A"}, row{"B", float64(70)}, row{"C"}, row{}, row{"Norm-referenced grading", "Yes"})))).To(ConsistOf("GRADING_INVALID"))
		})
		It("rejects S/U combined with A-F or norm-referenced and names the cells", func() {
			su := []row{{}, crit, {"S", float64(70)}, {"U", "Otherwise"}}
			issues := errs(grading(append([]row{crit, {"A", float64(80)}, {"F", "Otherwise"}}, su...)...))
			Expect(codes(issues)).To(ConsistOf("GRADING_MULTIPLE"))
			Expect(issues[0].Location).To(Equal("grading!B6"))
			Expect(issues[0].Title).To(ContainSubstring("S/U grading cannot be combined"))
			Expect(codes(errs(grading(crit, row{"A"}, row{}, row{"Norm-referenced grading", "Yes"}, row{}, crit, row{"S", float64(70)})))).To(ConsistOf("GRADING_MULTIPLE"))
			Expect(codes(errs(grading(crit, row{"A", float64(80)}, row{"B"}, row{}, row{"Norm-referenced grading", "Yes"}, row{}, crit, row{"S", float64(70)})))).To(ConsistOf("GRADING_MULTIPLE"))
			Expect(codes(errs(grading(crit, row{"A", float64(80)}, row{"B"}, row{}, crit, row{"S", float64(70)})))).To(ConsistOf("GRADING_MULTIPLE"))
		})
		It("reads the optional remarks row without treating it as a grade", func() {
			Expect(errs(grading(crit, row{"A"}, row{}, row{"Norm-referenced grading", "Yes"}, row{}, crit, row{"S"}, row{"U"}, row{},
				row{"Remarks on assessment  (if any)", "A needs at least 80"}))).To(BeEmpty())
			Expect(errs(grading(crit, row{"A"}, row{}, crit, row{"S", float64(70)}, row{"U", "Otherwise"}, row{},
				row{"Remarks on assessment (if any)", "free text"}, row{}, row{}, row{"\u0e27\u0e34\u0e18\u0e35\u0e01\u0e23\u0e2d\u0e01\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25: "}))).To(BeEmpty())
			// no gap before the remarks row: still not a grade
			Expect(errs(grading(crit, row{"A"}, row{}, crit, row{"S", float64(70)}, row{"U", "Otherwise"},
				row{"Remarks on assessment (if any)", "free text"}))).To(BeEmpty())
		})
		It("does not count a remark alone as a method", func() {
			Expect(codes(errs(grading(crit, row{"A"}, row{}, row{"Norm-referenced grading"}, row{}, crit, row{"S"}, row{},
				row{"Remarks on assessment (if any)", "text"})))).To(ConsistOf("GRADING_EMPTY"))
		})
		It("requires at least one method", func() {
			issues := errs(grading(crit, row{"A"}, row{"F"}, row{}, row{"Norm-referenced grading", "Yes / No"}))
			Expect(codes(issues)).To(ConsistOf("GRADING_EMPTY"))
			Expect(codes(errs(grading(crit, row{"A"}, row{}, row{"Norm-referenced grading", "No"})))).To(ConsistOf("GRADING_EMPTY"))
		})
		It("rejects a bad threshold with the cell", func() {
			issues := errs(grading(crit, row{"A", "high"}, row{"B", float64(150)}, row{"C", ">= 60"}))
			Expect(titles(issues)).To(ConsistOf(
				"grading!B2: threshold 'high' must be a number from 0 to 100 or 'Otherwise'",
				"grading!B3: threshold '150' must be a number from 0 to 100 or 'Otherwise'"))
			Expect(issues[0].Code).To(Equal("GRADING_INVALID"))
		})
		It("requires Otherwise to be the last grade", func() {
			issues := errs(grading(crit, row{"A", "Otherwise"}, row{"B", float64(70)}))
			Expect(titles(issues)).To(ConsistOf("grading!B2: 'Otherwise' must be the last grade"))
		})
		It("rejects an unknown norm-referenced answer", func() {
			Expect(titles(errs(grading(crit, row{"A", float64(80)}, row{}, row{"Norm-referenced grading", "Maybe"})))).To(ConsistOf(
				"grading!B4: 'Maybe' must be Yes or No"))
		})
		It("requires the criteria block", func() {
			Expect(codes(errs(grading(row{"Norm-referenced grading", "Yes"})))).To(ConsistOf("GRADING_INVALID"))
		})
	})

	It("lists every error of a broken workbook, all with description and fix", func() {
		issues := errs(func(b *book) {
			b.sheets["course-info"][3][1] = nil
			b.sheets["assessment"][1][1] = float64(10)
			b.sheets["schedule"][1][0] = "x"
		})
		Expect(codes(issues)).To(ConsistOf("XLSX_FIELD_EMPTY", "ASSESSMENT_SUM", "SCHEDULE_WEEK_INVALID"))
		for _, i := range issues {
			Expect(i.Description).NotTo(BeEmpty())
			Expect(i.SuggestedFix).To(ContainSubstring("metadata.xlsx"))
			Expect(strings.TrimSpace(i.Location)).NotTo(BeEmpty())
		}
	})
})
