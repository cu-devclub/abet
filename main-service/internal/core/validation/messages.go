package validation

import (
	"fmt"

	"abet/main-service/internal/core/domain"
)

// User-action texts of SRS section 7 (one per sub-section).
const (
	fixMissing   = "Ensure the 01-meta and 90-grades folders exist and that 01-meta/metadata.xlsx and 90-grades/overall-grades.pdf are included."
	fixStructure = "Remove extra folders and move loose files into their designated category folders. Maintain a maximum depth of two levels (e.g., 10-lectures/week01-part01.pdf)."
	fixNaming    = "Rename files using the required pattern (e.g., weekNN-partNN.pdf, asgNN-instructions.pdf) and re-export corrupted PDF files."
	fixMeta      = "Open 01-meta/metadata.xlsx, go to the sheet and cell named in the message, and correct it (see INSTRUCTOR_GUIDE)."
)

// Issue codes (stable identifiers, also used by the worker-failure parser).
const (
	CodeMissingFolder       = "MISSING_FOLDER"
	CodeMissingFile         = "MISSING_FILE"
	CodeIncompleteDocument  = "INCOMPLETE_DOCUMENT"
	CodeUnexpectedTopFolder = "UNEXPECTED_TOP_LEVEL_FOLDER"
	CodeUnexpectedNested    = "UNEXPECTED_NESTED_FOLDER"
	CodeUnexpectedTopFile   = "UNEXPECTED_TOP_LEVEL_FILE"
	CodeUnexpectedOutside   = "UNEXPECTED_FILE_OUTSIDE"
	CodeUnexpectedNestedFil = "UNEXPECTED_NESTED_FILE"
	CodeZipRoot             = "ZIP_ROOT"
	CodeZipTooLarge         = "ZIP_TOO_LARGE"
	CodeZipInvalid          = "ZIP_INVALID"
	CodeUnexpectedFileName  = "UNEXPECTED_FILE_NAME"
	CodeInvalidPDF          = "INVALID_PDF"
	CodeInvalidText         = "INVALID_TEXT"

	CodeOldFormat           = "OLD_PACKAGE_FORMAT"
	CodeXLSXUnreadable      = "XLSX_UNREADABLE"
	CodeXLSXSheetMissing    = "XLSX_SHEET_MISSING"
	CodeXLSXColumnMissing   = "XLSX_COLUMN_MISSING"
	CodeXLSXFieldEmpty      = "XLSX_FIELD_EMPTY"
	CodeCourseMismatch      = "COURSE_ID_MISMATCH"
	CodeSOColumnInvalid     = "SO_COLUMN_INVALID"
	CodeSOCellInvalid       = "SO_CELL_INVALID"
	CodeListEmpty           = "LIST_EMPTY"
	CodeScheduleWeekInvalid = "SCHEDULE_WEEK_INVALID"
	CodeScheduleEmpty       = "SCHEDULE_EMPTY"
	CodeAssessmentInvalid   = "ASSESSMENT_INVALID"
	CodeAssessmentSum       = "ASSESSMENT_SUM"
	CodeGradingInvalid      = "GRADING_INVALID"
	CodeGradingEmpty        = "GRADING_EMPTY"
	CodeGradingMultiple     = "GRADING_MULTIPLE"
	CodeGradingIncomplete   = "GRADING_INCOMPLETE"
	CodeGradingNormUnused   = "GRADING_NORM_UNUSED"

	CodeBuildFailed      = "BUILD_FAILED"
	CodeBuildValidation  = "BUILD_VALIDATION"
	CodeBuildNoOutput    = "BUILD_NO_OUTPUT"
	CodeQueueUnavailable = "QUEUE_UNAVAILABLE"
	CodeBuildTimeout     = "BUILD_TIMEOUT"
)

// causeAndFix holds the SRS "Cause / Explanation" and "User Action Required" texts of a code.
type causeAndFix struct {
	stage domain.Stage
	cause string
	fix   string
}

var catalog = map[string]causeAndFix{
	CodeMissingFolder:      {domain.StageMissing, "One or more of the required course folders (01-meta and 90-grades) are missing from the course package.", fixMissing},
	CodeMissingFile:        {domain.StageMissing, "A required file (01-meta/metadata.xlsx or 90-grades/overall-grades.pdf) is missing.", fixMissing},
	CodeIncompleteDocument: {domain.StageMissing, "Expected course documents (such as lecture slides, assignments, quizzes, exam papers, or grade sheets) are incomplete.", fixMissing},

	CodeUnexpectedTopFolder: {domain.StageStructure, "An unrecognized folder exists at the root of the submission.", fixStructure},
	CodeUnexpectedNested:    {domain.StageStructure, "A subfolder was created inside a category directory (category folders must remain flat).", fixStructure},
	CodeUnexpectedTopFile:   {domain.StageStructure, "A file was placed in the root directory instead of inside a category folder.", fixStructure},
	CodeUnexpectedOutside:   {domain.StageStructure, "Files reside in unauthorized subdirectories.", fixStructure},
	CodeUnexpectedNestedFil: {domain.StageStructure, "Files are nested deeper than 2 directory levels.", fixStructure},
	CodeZipRoot:             {domain.StageStructure, "The zip must contain the course folder (or the course folders) directly; several unrelated top-level folders were found.", fixStructure},
	CodeZipTooLarge:         {domain.StageStructure, "The archive contains too many files or expands to an unreasonable size.", "Remove unnecessary files and upload a smaller package (at most 2000 files and 1 GB uncompressed)."},
	CodeZipInvalid:          {domain.StageStructure, "The uploaded file could not be opened as a zip archive.", "Re-create the zip (for example by zipping the course folder again) and upload it again."},

	CodeUnexpectedFileName: {domain.StageNaming, "The filename does not match the strict naming contract defined in the specifications.", fixNaming},
	CodeInvalidPDF:         {domain.StageNaming, "The file has a .pdf extension but is corrupted, empty, or not a valid PDF.", fixNaming},
	CodeInvalidText:        {domain.StageNaming, "The text file contains binary corruption or is not encoded in UTF-8.", fixNaming},

	CodeOldFormat:           {domain.StageStructure, "The package uses the old layout (00-meta, 01-syllabus, 03-schedule and CSV templates). Only the new metadata.xlsx layout is accepted.", "Download the new template (Download Template on Course Portfolios), fill in 01-meta/metadata.xlsx and upload again."},
	CodeXLSXUnreadable:      {domain.StageCSV, "metadata.xlsx could not be opened as an Excel workbook.", "Re-save the file as .xlsx from Excel and upload again."},
	CodeXLSXSheetMissing:    {domain.StageCSV, "A required sheet is missing from metadata.xlsx.", fixMeta},
	CodeXLSXColumnMissing:   {domain.StageCSV, "A required header cell was deleted or renamed.", fixMeta},
	CodeXLSXFieldEmpty:      {domain.StageCSV, "A required value is missing.", fixMeta},
	CodeCourseMismatch:      {domain.StageCSV, "The course_id in metadata.xlsx differs from the course this portfolio is being uploaded to.", "Upload the portfolio to the matching course, or correct course_id in the course-info sheet of 01-meta/metadata.xlsx."},
	CodeSOColumnInvalid:     {domain.StageCSV, "The CLO-SO sheet needs unique SO1 to SO7 columns (any subset, at least one).", fixMeta},
	CodeSOCellInvalid:       {domain.StageCSV, "A CLO-SO cell must be S, M, W or empty.", fixMeta},
	CodeListEmpty:           {domain.StageCSV, "A sheet that needs at least one entry is empty.", fixMeta},
	CodeScheduleWeekInvalid: {domain.StageCSV, "Week values must be positive whole numbers (e.g., 1, 2, not \"Week 1\").", fixMeta},
	CodeScheduleEmpty:       {domain.StageCSV, "No valid schedule entries exist in the schedule sheet.", fixMeta},
	CodeAssessmentInvalid:   {domain.StageCSV, "An assessment row is incomplete or its percentage is not a whole number.", fixMeta},
	CodeAssessmentSum:       {domain.StageCSV, "The assessment percentages do not add up to 100.", fixMeta},
	CodeGradingInvalid:      {domain.StageCSV, "A grading threshold or the norm-referenced answer is invalid.", fixMeta},
	CodeGradingEmpty:        {domain.StageCSV, "No grading method is filled in.", fixMeta},
	CodeGradingMultiple:     {domain.StageCSV, "S/U grading is filled in together with A-F or norm-referenced grading; S/U must be used alone.", "Keep either the S/U block or the A-F / norm-referenced grading in the grading sheet of 01-meta/metadata.xlsx and clear the other. To explain a mixed rule, write it in the 'Remarks on assessment' row (row 17)."},
	CodeGradingIncomplete:   {domain.StageCSV, "The A-F grades are only partly filled and no norm-referenced grading covers the rest.", "Fill in the remaining grades or add 'Otherwise' as the last grade, or set Norm-referenced grading = Yes in the grading sheet of 01-meta/metadata.xlsx so the remaining grades are assigned by norm."},
	CodeGradingNormUnused:   {domain.StageCSV, "Norm-referenced grading is Yes but the A-F grades are complete, so no grades are left for it.", "Leave the lower grades blank (e.g. fill only A and B) so they are graded by norm, or set Norm-referenced grading to No in the grading sheet of 01-meta/metadata.xlsx."},

	CodeBuildFailed:      {domain.StageBuild, "The portfolio build service could not generate the PDF.", "Check the files in your package against the instructor package template and upload again. If the problem persists, contact an administrator."},
	CodeBuildValidation:  {domain.StageBuild, "The portfolio build service rejected the package during its own validation.", "Fix the problem described above and upload the package again."},
	CodeBuildNoOutput:    {domain.StageBuild, "The portfolio build finished without producing a PDF.", "Upload the package again. If the problem persists, contact an administrator."},
	CodeQueueUnavailable: {domain.StageBuild, "The portfolio build queue could not be reached.", "Please try again later."},
	CodeBuildTimeout:     {domain.StageBuild, "The portfolio build service did not finish in time.", "Upload the folder again. If this keeps happening, contact the system administrator."},
}

// NewIssue builds an issue of the given code with the SRS cause/fix filled in. Unknown codes yield a bare error issue.
func NewIssue(severity domain.Severity, code, title, location string) domain.Issue {
	c, ok := catalog[code]
	if !ok {
		return domain.Issue{Severity: severity, Stage: domain.StageBuild, Code: code, Title: title, Location: location}
	}
	return domain.Issue{
		Severity: severity, Stage: c.stage, Code: code, Title: title,
		Description: c.cause, Location: location, SuggestedFix: c.fix,
	}
}

func errIssue(code, title, location string) domain.Issue {
	return NewIssue(domain.SeverityError, code, title, location)
}

func warnIssue(code, title, location string) domain.Issue {
	return NewIssue(domain.SeverityWarning, code, title, location)
}

// Titles (SRS section 7, placeholders filled).

func titleMissingFolder(subdir string) string { return "Missing required folder: " + subdir }
func titleMissingFile(relpath string) string  { return "Missing required file: " + relpath }
func titleTopFolder(relpath string) string    { return "Unexpected top-level folder: " + relpath }
func titleNestedFolder(relpath string) string { return "Unexpected nested folder: " + relpath }
func titleTopFile(relpath string) string      { return "Unexpected top-level file: " + relpath }
func titleOutside(relpath string) string {
	return "Unexpected file outside required folders: " + relpath
}
func titleNestedFile(relpath string) string { return "Unexpected nested file path: " + relpath }
func titleFileName(category, rel string) string {
	return fmt.Sprintf("Unexpected file name in %s: %s", category, rel)
}
func titleInvalidPDF(relpath string) string {
	return "Invalid PDF content for file with .pdf extension: " + relpath
}
func titleInvalidText(suffix, relpath string) string {
	return fmt.Sprintf("Invalid text content for file with %s extension: %s", suffix, relpath)
}
func titleZipRoot(n int) string {
	return fmt.Sprintf("Submission zip must contain exactly one top-level folder. Found %d.", n)
}
func titleIncomplete(what string) string { return "Incomplete document: " + what }
