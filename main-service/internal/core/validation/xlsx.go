package validation

import (
	"bytes"
	"fmt"
	"io"
	"math"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/xuri/excelize/v2"
)

// MetadataPath is the one file every course folder must contain (relative to the course folder).
const MetadataPath = "01-meta/metadata.xlsx"

const (
	maxXLSXBytes = 32 << 20
	maxSO        = 7
)

// sheet is one worksheet as trimmed text cells (row-major, 0-based).
type sheet struct {
	name string
	rows [][]string
}

func (s *sheet) cell(r, c int) string {
	if r < 0 || r >= len(s.rows) || c < 0 || c >= len(s.rows[r]) {
		return ""
	}
	return s.rows[r][c]
}

func (s *sheet) ref(r, c int) string {
	name, _ := excelize.CoordinatesToCellName(c+1, r+1)
	return s.name + "!" + name
}

func (s *sheet) rowEmpty(r int) bool {
	for _, v := range s.rows[r] {
		if v != "" {
			return false
		}
	}
	return true
}

// findHeader returns (row, col) of the first cell whose normalised text satisfies match, scanning top-down.
func (s *sheet) findHeader(match func(string) bool) (int, int, bool) {
	for r, row := range s.rows {
		for c, v := range row {
			if v != "" && match(norm(v)) {
				return r, c, true
			}
		}
	}
	return 0, 0, false
}

var nonAlnum = regexp.MustCompile(`[^a-z0-9]+`)

// norm makes names comparable: lower case, only letters and digits ("CLO No." -> "clono").
func norm(s string) string { return nonAlnum.ReplaceAllString(strings.ToLower(s), "") }

// cleanNumber turns an Excel number such as "2301266.0" into "2301266"; other text is returned unchanged.
func cleanNumber(s string) string {
	if f, err := strconv.ParseFloat(s, 64); err == nil && f == math.Trunc(f) && math.Abs(f) < 1e15 {
		return strconv.FormatInt(int64(f), 10)
	}
	return s
}

// checkMetadata runs every metadata.xlsx rule (contract T13 section 2).
func (v *validator) checkMetadata(course *node) {
	f := course.fileAt(MetadataPath)
	if f == nil {
		return // reported by checkStructure
	}
	rc, err := f.file.Open()
	if err != nil {
		v.addErr(CodeXLSXUnreadable, "Cannot open "+MetadataPath, MetadataPath)
		return
	}
	defer rc.Close()
	data, err := io.ReadAll(io.LimitReader(rc, maxXLSXBytes+1))
	v.budget -= int64(len(data))
	if err != nil || len(data) > maxXLSXBytes {
		v.addErr(CodeXLSXUnreadable, "Cannot read "+MetadataPath+" (unreadable or larger than 32 MB)", MetadataPath)
		return
	}
	wb, err := excelize.OpenReader(bytes.NewReader(data), excelize.Options{UnzipSizeLimit: 256 << 20, UnzipXMLSizeLimit: 64 << 20})
	if err != nil {
		v.addErr(CodeXLSXUnreadable, MetadataPath+" is not a valid .xlsx workbook", MetadataPath)
		return
	}
	defer wb.Close()

	sheets := map[string]string{} // normalised name -> real name
	for _, n := range wb.GetSheetList() {
		sheets[norm(n)] = n
	}
	load := func(name string) *sheet {
		real, ok := sheets[norm(name)]
		if !ok {
			v.addErr(CodeXLSXSheetMissing, fmt.Sprintf("Sheet '%s' is missing in %s", name, MetadataPath), MetadataPath)
			return nil
		}
		rows, err := wb.GetRows(real)
		if err != nil {
			v.addErr(CodeXLSXUnreadable, fmt.Sprintf("Cannot read sheet '%s' in %s", real, MetadataPath), MetadataPath)
			return nil
		}
		s := &sheet{name: real, rows: rows}
		for i := range s.rows {
			for j := range s.rows[i] {
				s.rows[i][j] = strings.TrimSpace(s.rows[i][j])
			}
		}
		return s
	}

	// The materials sheet may be empty and has no rule, so it is not read here.
	if s := load("course-info"); s != nil {
		v.checkCourseInfo(s)
	}
	if s := load("CLO-SO"); s != nil {
		v.checkCLO(s)
	}
	if s := load("instructors"); s != nil {
		v.checkList(s, "Course Instructors")
	}
	if s := load("topics"); s != nil {
		v.checkList(s, "Topics")
	}
	if s := load("schedule"); s != nil {
		v.checkSchedule(s)
	}
	if s := load("assessment"); s != nil {
		v.checkAssessment(s)
	}
	if s := load("grading"); s != nil {
		v.checkGrading(s)
	}
}

var courseInfoRequired = []string{"course_id", "course_credits", "required_or_elective", "course_description"}

func (v *validator) checkCourseInfo(s *sheet) {
	type field struct {
		value string
		row   int
	}
	fields := map[string]field{}
	for r := range s.rows {
		key := strings.ReplaceAll(strings.ToLower(s.cell(r, 0)), " ", "_")
		if key == "" {
			continue
		}
		if _, dup := fields[key]; !dup {
			fields[key] = field{s.cell(r, 1), r}
		}
	}
	for _, k := range courseInfoRequired {
		f, ok := fields[k]
		switch {
		case !ok:
			v.addErr(CodeXLSXFieldEmpty, fmt.Sprintf("Sheet '%s': required field '%s' is missing (column A)", s.name, k), s.name)
		case f.value == "":
			v.addErr(CodeXLSXFieldEmpty, fmt.Sprintf("%s: '%s' is required", s.ref(f.row, 1), k), s.ref(f.row, 1))
		}
	}
	if f, ok := fields["course_id"]; ok && f.value != "" && v.expectedCode != "" {
		got, want := cleanNumber(f.value), strings.TrimSpace(v.expectedCode)
		if !strings.EqualFold(got, want) {
			v.addErr(CodeCourseMismatch, fmt.Sprintf("%s: course_id %s does not match course %s", s.ref(f.row, 1), got, want), s.ref(f.row, 1))
		}
	}
}

var soHeaderRe = regexp.MustCompile(`^so(\d+)$`)

func (v *validator) checkCLO(s *sheet) {
	hr, noCol, ok := s.findHeader(func(n string) bool { return n == "clono" })
	if !ok {
		v.addErr(CodeXLSXColumnMissing, fmt.Sprintf("Sheet '%s': header 'CLO No.' not found", s.name), s.name)
		return
	}
	descCol := -1
	type soCol struct{ n, col int }
	var sos []soCol
	seen := map[int]bool{}
	bad := false
	for c, h := range s.rows[hr] {
		n := norm(h)
		if n == "clodescription" {
			descCol = c
		}
		m := soHeaderRe.FindStringSubmatch(n)
		if m == nil {
			continue
		}
		num, _ := strconv.Atoi(m[1])
		switch {
		case num < 1 || num > maxSO:
			bad = true
			v.addErr(CodeSOColumnInvalid, fmt.Sprintf("%s: '%s' is not a valid outcome column (use SO1 to SO7)", s.ref(hr, c), h), s.ref(hr, c))
		case seen[num]:
			bad = true
			v.addErr(CodeSOColumnInvalid, fmt.Sprintf("%s: duplicate column SO%d", s.ref(hr, c), num), s.ref(hr, c))
		default:
			seen[num] = true
			sos = append(sos, soCol{num, c})
		}
	}
	if descCol < 0 {
		v.addErr(CodeXLSXColumnMissing, fmt.Sprintf("%s: header 'CLO Description' not found", s.ref(hr, noCol)), s.name)
	}
	if len(sos) == 0 && !bad {
		v.addErr(CodeSOColumnInvalid, fmt.Sprintf("Sheet '%s': no SO column found (add SO1 to SO7 headers)", s.name), s.name)
	}
	sort.Slice(sos, func(i, j int) bool { return sos[i].n < sos[j].n })

	clos := 0
	for r := hr + 1; r < len(s.rows); r++ {
		if s.rowEmpty(r) {
			continue
		}
		if s.cell(r, noCol) == "" {
			// A row with nothing in the CLO / SO columns is a notes-only row and is ignored.
			used := s.cell(r, descCol) != ""
			for _, so := range sos {
				used = used || s.cell(r, so.col) != ""
			}
			if used {
				v.addErr(CodeXLSXFieldEmpty, fmt.Sprintf("%s: 'CLO No.' is required", s.ref(r, noCol)), s.ref(r, noCol))
			}
			continue
		}
		clos++
		for _, so := range sos {
			if val := s.cell(r, so.col); val != "" && val != "S" && val != "M" && val != "W" {
				v.addErr(CodeSOCellInvalid, fmt.Sprintf("%s: '%s' is not allowed in SO%d (use S, M, W or leave empty)", s.ref(r, so.col), val, so.n), s.ref(r, so.col))
			}
		}
	}
	if clos == 0 {
		v.addErr(CodeListEmpty, fmt.Sprintf("Sheet '%s': at least one CLO row is required", s.name), s.name)
	}
}

// checkList requires the header and at least one entry below it (instructors, topics).
func (v *validator) checkList(s *sheet, header string) {
	hr, col, ok := s.findHeader(func(n string) bool { return n == norm(header) })
	if !ok {
		v.addErr(CodeXLSXColumnMissing, fmt.Sprintf("Sheet '%s': header '%s' not found", s.name, header), s.name)
		return
	}
	for r := hr + 1; r < len(s.rows); r++ {
		if s.cell(r, col) != "" {
			return
		}
	}
	v.addErr(CodeListEmpty, fmt.Sprintf("Sheet '%s': at least one entry is required under '%s'", s.name, header), s.name)
}

func (v *validator) checkSchedule(s *sheet) {
	hr, weekCol, ok := s.findHeader(func(n string) bool { return n == "week" })
	topicCol := -1
	if ok {
		for c, h := range s.rows[hr] {
			if norm(h) == "topic" {
				topicCol = c
			}
		}
	}
	if !ok || topicCol < 0 {
		v.addErr(CodeXLSXColumnMissing, fmt.Sprintf("Sheet '%s': headers 'Week' and 'Topic' are required", s.name), s.name)
		return
	}
	valid, bad := 0, false
	for r := hr + 1; r < len(s.rows); r++ {
		weekRaw, topic := s.cell(r, weekCol), s.cell(r, topicCol)
		if weekRaw == "" && topic == "" {
			continue
		}
		ref := s.ref(r, weekCol)
		if weekRaw == "" {
			bad = true
			v.addErr(CodeScheduleWeekInvalid, fmt.Sprintf("%s: week is required when a topic is given", ref), ref)
			continue
		}
		f, err := strconv.ParseFloat(weekRaw, 64)
		if err != nil || f != math.Trunc(f) {
			bad = true
			v.addErr(CodeScheduleWeekInvalid, fmt.Sprintf("%s: invalid week '%s' (use a whole number such as 1, 2)", ref, weekRaw), ref)
			continue
		}
		if f <= 0 {
			bad = true
			v.addErr(CodeScheduleWeekInvalid, fmt.Sprintf("%s: week must be greater than 0", ref), ref)
			continue
		}
		if topic != "" {
			valid++
		}
	}
	if valid == 0 && !bad {
		v.addErr(CodeScheduleEmpty, fmt.Sprintf("Sheet '%s': at least one week/topic row is required", s.name), s.name)
	}
}

func (v *validator) checkAssessment(s *sheet) {
	hr, typeCol, ok := s.findHeader(func(n string) bool { return n == "assessmenttype" })
	pctCol := -1
	if ok {
		for c, h := range s.rows[hr] {
			if strings.HasPrefix(norm(h), "percentage") {
				pctCol = c
			}
		}
	}
	if !ok || pctCol < 0 {
		v.addErr(CodeXLSXColumnMissing, fmt.Sprintf("Sheet '%s': headers 'Assessment Type' and 'Percentage (Total 100%%)' are required", s.name), s.name)
		return
	}
	sum, rows, bad := 0, 0, false
	for r := hr + 1; r < len(s.rows); r++ {
		typ, pct := s.cell(r, typeCol), s.cell(r, pctCol)
		if typ == "" && pct == "" {
			continue
		}
		rows++
		if typ == "" || pct == "" {
			bad = true
			ref := s.ref(r, typeCol)
			if typ != "" {
				ref = s.ref(r, pctCol)
			}
			v.addErr(CodeAssessmentInvalid, fmt.Sprintf("%s: both assessment type and percentage are required", ref), ref)
			continue
		}
		f, err := strconv.ParseFloat(pct, 64)
		if err != nil || f != math.Trunc(f) || f < 0 {
			bad = true
			v.addErr(CodeAssessmentInvalid, fmt.Sprintf("%s: percentage '%s' must be a whole number >= 0", s.ref(r, pctCol), pct), s.ref(r, pctCol))
			continue
		}
		sum += int(f)
	}
	switch {
	case rows == 0:
		v.addErr(CodeAssessmentInvalid, fmt.Sprintf("Sheet '%s': at least one assessment row is required", s.name), s.name)
	case !bad && sum != 100:
		v.addErr(CodeAssessmentSum, fmt.Sprintf("Sheet '%s': percentages add up to %d, they must total 100", s.name, sum), s.name)
	}
}

// checkGrading enforces "exactly one grading method": the A-F block, the norm-referenced "Yes" or the S/U block
// (the first and second "Criteria-reference grading" headers). The optional "Remarks on assessment" row and the
// how-to rows below the table are free text; they never count as a method or a grade.
func (v *validator) checkGrading(s *sheet) {
	type method struct{ name, ref string }
	var methods []method
	blocks, invalid := 0, false
	for r := range s.rows {
		a := s.cell(r, 0)
		switch key := norm(a); {
		case key == "criteriareferencegrading":
			blocks++
			ref, bad := v.checkGradeBlock(s, r)
			invalid = invalid || bad
			if ref != "" {
				name := "criteria-reference (A-F)"
				if blocks > 1 {
					name = "S/U"
				}
				methods = append(methods, method{name, ref})
			}
		case key == "normreferencedgrading":
			switch strings.ToLower(s.cell(r, 1)) {
			case "yes":
				methods = append(methods, method{"norm-referenced", s.ref(r, 1)})
			case "", "no", "yes / no": // "Yes / No" is the placeholder of old templates
			default:
				invalid = true
				v.addErr(CodeGradingInvalid, fmt.Sprintf("%s: '%s' must be Yes or No", s.ref(r, 1), s.cell(r, 1)), s.ref(r, 1))
			}
		}
	}
	switch {
	case blocks == 0:
		v.addErr(CodeGradingInvalid, fmt.Sprintf("Sheet '%s': block 'Criteria-reference grading' not found", s.name), s.name)
	case len(methods) > 1:
		var parts []string
		for _, m := range methods {
			parts = append(parts, fmt.Sprintf("%s (%s)", m.name, m.ref))
		}
		v.addErr(CodeGradingMultiple, fmt.Sprintf("Sheet '%s': fill in only one grading method, found %s. Use 'Remarks on assessment' to explain a mixed rule", s.name, strings.Join(parts, " and ")), methods[1].ref)
	case len(methods) == 0 && !invalid:
		v.addErr(CodeGradingEmpty, fmt.Sprintf("Sheet '%s': fill in at least one grading method", s.name), s.name)
	}
}

// gradingFreeText reports rows that end a grade block: the remarks row (grading!A17) and the how-to rows.
func gradingFreeText(label string) bool {
	return strings.HasPrefix(norm(label), "remarksonassessment") || strings.HasPrefix(strings.TrimSpace(label), "\u0e27\u0e34\u0e18\u0e35\u0e01\u0e23\u0e2d\u0e01\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25")
}

// checkGradeBlock validates the grade rows under a "Criteria-reference grading" header row. It returns the cell of
// the first filled threshold ("" when the block is empty) and whether an error was found.
func (v *validator) checkGradeBlock(s *sheet, header int) (filledRef string, bad bool) {
	lastFilled := -1
	for r := header + 1; r < len(s.rows) && s.cell(r, 0) != "" && !gradingFreeText(s.cell(r, 0)); r++ {
		th := s.cell(r, 1)
		if th == "" {
			continue
		}
		if filledRef == "" {
			filledRef = s.ref(r, 1)
		}
		if strings.EqualFold(th, "otherwise") {
			lastFilled = r
			continue
		}
		t := strings.TrimSpace(strings.TrimPrefix(th, ">="))
		if f, err := strconv.ParseFloat(t, 64); err != nil || f < 0 || f > 100 {
			bad = true
			v.addErr(CodeGradingInvalid, fmt.Sprintf("%s: threshold '%s' must be a number from 0 to 100 or 'Otherwise'", s.ref(r, 1), th), s.ref(r, 1))
		}
	}
	if lastFilled >= 0 {
		for r := lastFilled + 1; r < len(s.rows) && s.cell(r, 0) != "" && !gradingFreeText(s.cell(r, 0)); r++ {
			if s.cell(r, 1) != "" {
				bad = true
				v.addErr(CodeGradingInvalid, fmt.Sprintf("%s: 'Otherwise' must be the last grade", s.ref(lastFilled, 1)), s.ref(lastFilled, 1))
				break
			}
		}
	}
	return filledRef, bad
}
