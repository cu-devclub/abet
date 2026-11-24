package importplan_test

import (
	"bytes"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
	"github.com/xuri/excelize/v2"

	"abet/main-service/internal/application/importplan"
	"abet/main-service/internal/core/domain"
)

var xlsxHeader = []any{"Course ID", "course name", "Semester", "user email", "user role", "upload permission", "download permission"}

// workbook builds an xlsx with the given rows (row 1 first) on sheet name.
func workbook(sheet string, rows ...[]any) []byte {
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()
	Expect(f.SetSheetName("Sheet1", sheet)).To(Succeed())
	for i, r := range rows {
		cell, _ := excelize.CoordinatesToCellName(1, i+1)
		Expect(f.SetSheetRow(sheet, cell, &r)).To(Succeed())
	}
	buf, err := f.WriteToBuffer()
	Expect(err).NotTo(HaveOccurred())
	return buf.Bytes()
}

var _ = Describe("ParseMapping / ParseXLSX", func() {
	It("parses a valid workbook, normalising numeric codes and boolean cells", func() {
		res := importplan.ParseMapping(workbook("Sheet1", xlsxHeader,
			[]any{2301173.0, "Calculus", 1.0, "Alice@Chula.ac.th", "Instructor", true, false},
			[]any{"2301173", "Calculus", "1", "bob@chula.ac.th", "staff", "No", "Yes"},
			[]any{"2301173.0", "Calculus", "1.0", "", "", "", ""},
		), allowed)
		Expect(res.Errors).To(BeEmpty())
		Expect(res.RowCount).To(Equal(3))
		Expect(res.Rows).To(Equal([]domain.ImportRow{
			{Row: 2, CourseCode: "2301173", CourseName: "Calculus", Semester: 1, Email: "alice@chula.ac.th", Role: domain.RoleInstructor, CanUpload: true},
			{Row: 3, CourseCode: "2301173", CourseName: "Calculus", Semester: 1, Email: "bob@chula.ac.th", Role: domain.RoleStaff, CanDownload: true},
			{Row: 4, CourseCode: "2301173", CourseName: "Calculus", Semester: 1},
		}))
	})

	It("skips empty rows and reports the Excel row number", func() {
		res := importplan.ParseMapping(workbook("Sheet1", xlsxHeader,
			[]any{"1", "A", 1},
			[]any{},
			[]any{"2", "B", "x"},
		), allowed)
		Expect(res.RowCount).To(Equal(2))
		Expect(res.Errors).To(Equal([]domain.ImportError{{Row: 4, Message: "semester must be 1, 2 or 3"}}))
	})

	It("rejects a bad header and a header-only workbook", func() {
		res := importplan.ParseMapping(workbook("Sheet1", []any{"course id", "semester"}, []any{"1", 1}), allowed)
		Expect(errorsOf(res)).To(Equal([]string{"missing column: course name"}))
		res = importplan.ParseMapping(workbook("Sheet1", xlsxHeader), allowed)
		Expect(errorsOf(res)).To(ConsistOf("the file has no data rows"))
	})

	It("prefers a sheet named mapping", func() {
		f := excelize.NewFile()
		_, err := f.NewSheet("mapping")
		Expect(err).NotTo(HaveOccurred())
		first := []any{"nonsense"}
		Expect(f.SetSheetRow("Sheet1", "A1", &first)).To(Succeed())
		hdr, row := xlsxHeader, []any{"9", "Z", 2}
		Expect(f.SetSheetRow("mapping", "A1", &hdr)).To(Succeed())
		Expect(f.SetSheetRow("mapping", "A2", &row)).To(Succeed())
		buf, _ := f.WriteToBuffer()
		res := importplan.ParseMapping(buf.Bytes(), allowed)
		Expect(res.Errors).To(BeEmpty())
		Expect(res.Rows).To(HaveLen(1))
	})

	It("detects xlsx by content even when sent as a .csv, and still parses real CSV", func() {
		x := workbook("Sheet1", xlsxHeader, []any{"1", "A", 1})
		Expect(importplan.ParseMapping(x, allowed).Rows).To(HaveLen(1))
		csvRes := importplan.ParseMapping([]byte(header+"1,A,1,,,,\n"), allowed)
		Expect(csvRes.Errors).To(BeEmpty())
		Expect(csvRes.Rows).To(HaveLen(1))
	})

	It("gives the same plan shape for xlsx and csv", func() {
		x := importplan.ParseMapping(workbook("Sheet1", xlsxHeader, []any{"1", "A", 1, "a@chula.ac.th", "Staff", "Yes", "No"}), allowed)
		c := importplan.ParseMapping([]byte(header+"1,A,1,a@chula.ac.th,Staff,Yes,No\n"), allowed)
		Expect(x).To(Equal(c))
	})

	It("reports a corrupt zip", func() {
		res := importplan.ParseMapping(append(bytes.Clone([]byte("PK\x03\x04")), "junk"...), allowed)
		Expect(res.Errors).To(HaveLen(1))
		Expect(res.Errors[0].Message).To(HavePrefix("cannot read XLSX"))
	})
})
