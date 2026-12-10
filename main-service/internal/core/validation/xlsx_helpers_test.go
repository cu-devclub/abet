package validation_test

import (
	"bytes"

	. "github.com/onsi/gomega"
	"github.com/xuri/excelize/v2"
)

// book is an in-memory metadata.xlsx: ordered sheets of rows (cells are strings, float64, int or nil).
type book struct {
	order  []string
	sheets map[string][][]any
}

func (b *book) set(name string, rows ...[]any) *book {
	if _, ok := b.sheets[name]; !ok {
		b.order = append(b.order, name)
	}
	b.sheets[name] = rows
	return b
}

func (b *book) drop(name string) *book {
	delete(b.sheets, name)
	for i, n := range b.order {
		if n == name {
			b.order = append(b.order[:i], b.order[i+1:]...)
			break
		}
	}
	return b
}

func (b *book) bytes() []byte {
	f := excelize.NewFile()
	for i, name := range b.order {
		if i == 0 {
			Expect(f.SetSheetName("Sheet1", name)).To(Succeed())
		} else {
			_, err := f.NewSheet(name)
			Expect(err).NotTo(HaveOccurred())
		}
		for r, row := range b.sheets[name] {
			cell, _ := excelize.CoordinatesToCellName(1, r+1)
			Expect(f.SetSheetRow(name, cell, &row)).To(Succeed())
		}
	}
	var buf bytes.Buffer
	Expect(f.Write(&buf)).To(Succeed())
	return buf.Bytes()
}

type row = []any

// validBook mirrors metadataExample.xlsx (5 SO columns) with course id 1234567.
func validBook() *book {
	b := &book{sheets: map[string][][]any{}}
	b.set("folder-structure")
	b.set("course-info",
		row{"Field", "Value"},
		row{"course_id", float64(1234567)},
		row{"course_name", "Elementary Data Literacy"},
		row{"course_credits", float64(3)},
		row{"semester", float64(1)},
		row{"required_or_elective", "Required"},
		row{"course_description", "Data collection; data visualization"},
		row{"prerequisites", "2301172 OR 2301173"},
		row{"corequisites", float64(2301286)},
		row{"concurrent", "None"})
	b.set("CLO-SO",
		row{"CLO No.", "CLO Description", "SO1", "SO2", "SO3", "SO4", "SO5"},
		row{"CLO1", "xxxx", "W"},
		row{"CLO2", "xxxx", nil, "S", "M"},
		row{"CLO3", "xxxx", nil, nil, "S"},
		row{"CLO4", "xxxx", nil, "W", nil, "M"})
	b.set("instructors", row{"Course Instructors"}, row{"Dr Alice"}, row{"Dr Bob"})
	b.set("topics", row{"Topics"}, row{"Introduction"}, row{"Visualisation"})
	b.set("schedule",
		row{"Week", "Topic", "Note: column A must be integer"},
		row{float64(1), "Introduction"},
		row{float64(2), "Measurement"},
		row{float64(3), "Midterm Exam Week"})
	b.set("materials", row{"Required Textbook or Materials"}, row{"Knaflic. Storytelling with data."})
	b.set("assessment",
		row{"Assessment Type", "Percentage (Total 100%)", nil, "Note"},
		row{"Project I", float64(20)}, row{"Project II", float64(20)}, row{"Midterm", float64(30)}, row{"Final", float64(30)})
	b.set("grading",
		row{"Criteria-reference grading", ">= Threshold"},
		row{"A", float64(85)}, row{"B+", float64(80)}, row{"B", float64(75)}, row{"C+", float64(70)},
		row{"C", float64(60)}, row{"D+", float64(55)}, row{"D", float64(50)}, row{"F", "Otherwise"},
		row{},
		row{"Norm-referenced grading"},
		row{},
		row{"Criteria-reference grading", ">= Threshold"},
		row{"S"}, row{"U"},
		row{},
		row{"Remarks on assessment (if any)"})
	return b
}

// withBook returns the course folder with metadata.xlsx replaced by the (modified) valid workbook.
func (p pkg) withBook(edit func(b *book)) pkg {
	b := validBook()
	if edit != nil {
		edit(b)
	}
	p[metadata] = b.bytes()
	return p
}
