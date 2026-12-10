package validation_test

import (
	"strings"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"

	"abet/main-service/internal/core/domain"
	"abet/main-service/internal/core/validation"
)

var _ = Describe("ParseWorkerFailure", func() {
	It("extracts bullet lines after Errors: and maps known messages", func() {
		text := "Pipeline processing failed for job 6f1c2c1e-1111-4a2b-9c3d-000000000001: Validation failed for 2301173-Calculus.\n" +
			"Errors:\n" +
			"  • Unexpected file name in 10-lectures: 10-lectures/Week1.pdf\n" +
			"  • Invalid PDF content for file with .pdf extension: 20-assignments/asg01-high.pdf\n" +
			"  • schedule!A3: invalid week 'Week 1'.\n" +
			"  • Some brand new worker complaint\n" +
			"\n--- Validation Report (/tmp/x/report.md) ---\n# Report\n  • not an error line\n"
		issues := validation.ParseWorkerFailure(text)
		Expect(titles(issues)).To(Equal([]string{
			"Unexpected file name in 10-lectures: 10-lectures/Week1.pdf",
			"Invalid PDF content for file with .pdf extension: 20-assignments/asg01-high.pdf",
			"schedule!A3: invalid week 'Week 1'.",
			"Some brand new worker complaint",
		}))
		Expect(codes(issues)).To(Equal([]string{"UNEXPECTED_FILE_NAME", "INVALID_PDF", "BUILD_VALIDATION", "BUILD_VALIDATION"}))
		Expect(issues[0].Stage).To(Equal(domain.StageNaming))
		Expect(issues[0].Location).To(Equal("10-lectures/Week1.pdf"))
		Expect(issues[0].SuggestedFix).NotTo(BeEmpty())
		Expect(issues[3].Stage).To(Equal(domain.StageBuild))
		Expect(issues[3].Severity).To(Equal(domain.SeverityError))
	})

	It("accepts '-' bullets and CRLF", func() {
		text := "Pipeline processing failed for job x: Validation failed for c.\r\nErrors:\r\n  - Missing required folder: 02-textbook\r\n  - Missing required file: 01-meta/metadata.xlsx\r\n"
		Expect(titles(validation.ParseWorkerFailure(text))).To(Equal([]string{
			"Missing required folder: 02-textbook",
			"Missing required file: 01-meta/metadata.xlsx",
		}))
	})

	It("maps a bare zip-root failure", func() {
		issues := validation.ParseWorkerFailure("Pipeline processing failed for job abc: Submission zip must contain exactly one top-level folder. Found 3.")
		Expect(issues).To(HaveLen(1))
		Expect(issues[0].Code).To(Equal("ZIP_ROOT"))
		Expect(issues[0].Title).To(Equal("Submission zip must contain exactly one top-level folder. Found 3."))
	})

	It("keeps worker messages it does not know (metadata.xlsx rules) as BUILD_VALIDATION", func() {
		issues := validation.ParseWorkerFailure("Pipeline processing failed for job j: Validation failed for c.\nErrors:\n  - assessment!B3: percentage '15%' must be a whole number\n")
		Expect(codes(issues)).To(Equal([]string{"BUILD_VALIDATION"}))
		Expect(titles(issues)).To(Equal([]string{"assessment!B3: percentage '15%' must be a whole number"}))
	})

	It("falls back to BUILD_FAILED with the tail of the text and no traceback", func() {
		latex := "latexmk failed for /tmp/x/Course-main-tex/main.tex (exit code 12).\n--- LaTeX Log Errors ---\n! Undefined control sequence.\nl.42 \\foo\n"
		issues := validation.ParseWorkerFailure("Pipeline processing failed for job j: " + latex)
		Expect(issues).To(HaveLen(1))
		Expect(issues[0].Code).To(Equal("BUILD_FAILED"))
		Expect(issues[0].Title).To(Equal("PDF generation failed"))
		Expect(issues[0].Stage).To(Equal(domain.StageBuild))
		Expect(issues[0].Description).To(ContainSubstring("Undefined control sequence"))
	})

	It("cuts a Python traceback and caps the description at 2000 characters", func() {
		long := strings.Repeat("x", 3000)
		text := "Pipeline processing failed for job j: " + long + "\nTraceback (most recent call last):\n  File \"a.py\", line 1\nRuntimeError: boom"
		issues := validation.ParseWorkerFailure(text)
		Expect(issues).To(HaveLen(1))
		Expect([]rune(issues[0].Description)).To(HaveLen(2000))
		Expect(issues[0].Description).NotTo(ContainSubstring("Traceback"))
	})

	It("handles empty text and Errors: without bullets", func() {
		Expect(codes(validation.ParseWorkerFailure(""))).To(Equal([]string{"BUILD_FAILED"}))
		Expect(codes(validation.ParseWorkerFailure("Validation failed for c.\nErrors:\n\nnothing"))).To(Equal([]string{"BUILD_FAILED"}))
	})
})

// Captured from the real worker (abet-portfolio-service) during the T05 end-to-end run: the error text starts with the
// pipeline's log output, then the SystemExit message with the "Errors:" block, then the validation report.
var _ = Describe("ParseWorkerFailure with real worker output", func() {
	It("parses the validation failure of a course folder the worker rejects", func() {
		text := "Pipeline processing failed for job probe-0001: 2026-10-09 15:39:13,111 [INFO] [Config] Connecting to MariaDB at abet-mariadb:3306 (DB: 'abet_db')...\n" +
			"2026-10-09 15:39:13,158 [WARNING] [Config] MariaDB unavailable. Falling back to settings.json...\n" +
			"2026-10-09 15:39:13,195 [INFO] [Config] Initial validation failed for probe with 4 error(s). Attempting auto-repair...\n" +
			"2026-10-09 15:39:13,224 [ERROR] [Config] Validation failed for probe with 4 error(s):\n" +
			"  • Missing required folder: 90-grades\n" +
			"  • Missing required file: 01-meta/metadata.xlsx\n" +
			"2026-10-09 15:39:13,224 [ERROR] [Config] --- Validation Report (probe-validation.md) ---\n" +
			"# Validation Report: probe\n## Errors\n- Missing required folder: 90-grades\n" +
			"Validation failed for probe.\nErrors:\n" +
			"  • Missing required folder: 90-grades\n" +
			"  • Missing required file: 01-meta/metadata.xlsx\n" +
			"  • Unexpected file name in 10-lectures: 10-lectures/Week1.pdf\n" +
			"  • Invalid PDF content for file with .pdf extension: 10-lectures/Week1.pdf\n\n" +
			"--- Validation Report (/tmp/x/probe-validation.md) ---\n# Validation Report: probe\n## Errors\n- Missing required folder: 90-grades\n"
		issues := validation.ParseWorkerFailure(text)
		Expect(titles(issues)).To(Equal([]string{
			"Missing required folder: 90-grades",
			"Missing required file: 01-meta/metadata.xlsx",
			"Unexpected file name in 10-lectures: 10-lectures/Week1.pdf",
			"Invalid PDF content for file with .pdf extension: 10-lectures/Week1.pdf",
		}))
		Expect(codes(issues)).To(Equal([]string{"MISSING_FOLDER", "MISSING_FILE", "UNEXPECTED_FILE_NAME", "INVALID_PDF"}))
	})

	It("keeps the latexmk message of a LaTeX failure, not the log noise before it", func() {
		text := "Pipeline processing failed for job j: 2026-10-09 15:38:52,958 [INFO] [Config] Auto-registered missing course\n" +
			"2026-10-09 15:38:55,155 [ERROR] [Config] latexmk failed for /tmp/x/main.tex (exit code 12).\n--- LaTeX Log Errors ---\nlibxpdf: noise\n" +
			"latexmk failed for /tmp/x/main.tex (exit code 12).\n--- LaTeX Log Errors ---\n==> Fatal error occurred, no output PDF file produced!\n--- latexmk stderr ---\nlibxpdf: Syntax Error: Couldn't read page catalog\n"
		issues := validation.ParseWorkerFailure(text)
		Expect(issues).To(HaveLen(1))
		Expect(issues[0].Code).To(Equal("BUILD_FAILED"))
		Expect(issues[0].Description).To(HavePrefix("latexmk failed for /tmp/x/main.tex"))
		Expect(issues[0].Description).To(ContainSubstring("Couldn't read page catalog"))
		Expect(issues[0].Description).NotTo(ContainSubstring("Auto-registered"))
	})
})
