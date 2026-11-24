// Package templates serves the downloadable templates: the instructor package folder (zipped on the fly)
// and the sample course/instructor mapping CSV.
package templates

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"os"
	"path"
	"strings"

	"github.com/xuri/excelize/v2"

	"abet/main-service/internal/core/domain"
	"abet/main-service/internal/core/port"
)

// ZipRoot is the folder name every entry of the instructor package zip lives in.
const ZipRoot = "course-id-course-name"

var mappingHeader = []string{"course id", "course name", "semester", "user email", "user role", "upload permission", "download permission"}

// mappingCSV is the documented format of the mapping import (api.md): the header only.
const mappingCSV = "course id,course name,semester,user email,user role,upload permission,download permission\r\n"

// mappingExample is the mock data of the example workbook (D31).
var mappingExample = [][]any{
	{"2301173", "Calculus I", 1, "somchai.j@chula.ac.th", "Instructor", "Yes", "Yes"},
	{"2301173", "Calculus I", 1, "malee.s@chula.ac.th", "Staff", "Yes", "Yes"},
	{"2302127", "Physics II", 2, "anan.p@chula.ac.th", "Instructor", "Yes", "No"},
	{"2302127", "Physics II", 2, "pim.k@chula.ac.th", "Staff", "No", "Yes"},
	{"2303151", "Organic Chemistry", 1, "wipa.t@chula.ac.th", "Instructor", "Yes", "Yes"},
	{"2303151", "Organic Chemistry", 1, "niran.r@chula.ac.th", "Staff", "No", "No"},
}

// Service implements port.TemplateService.
type Service struct {
	packageDir string
	storage    port.Storage // holds the custom template (System Config); nil = always the default
}

var _ port.TemplateService = (*Service)(nil)

// New returns a service that serves the custom template from storage when one was uploaded, else zips packageDir
// (INSTRUCTOR_PACKAGE_DIR).
func New(packageDir string, storage port.Storage) *Service {
	return &Service{packageDir: packageDir, storage: storage}
}

func (s *Service) CourseMappingCSV() []byte { return []byte(mappingCSV) }

// CourseMappingXLSX builds the mapping workbook: the header only, or (example) the header plus 6 mock rows.
// Header is bold, row 1 frozen, and role/permission cells have Yes/No drop-down lists.
func (s *Service) CourseMappingXLSX(example bool) ([]byte, error) {
	f := excelize.NewFile()
	defer func() { _ = f.Close() }()
	const sheet = "mapping"
	if err := f.SetSheetName("Sheet1", sheet); err != nil {
		return nil, err
	}
	if err := f.SetSheetRow(sheet, "A1", &mappingHeader); err != nil {
		return nil, err
	}
	if example {
		for i, row := range mappingExample {
			if err := f.SetSheetRow(sheet, fmt.Sprintf("A%d", i+2), &row); err != nil {
				return nil, err
			}
		}
	}
	bold, err := f.NewStyle(&excelize.Style{Font: &excelize.Font{Bold: true}})
	if err != nil {
		return nil, err
	}
	if err := f.SetCellStyle(sheet, "A1", "G1", bold); err != nil {
		return nil, err
	}
	for col, w := range []float64{14, 32, 10, 32, 14, 20, 22} {
		name, _ := excelize.ColumnNumberToName(col + 1)
		if err := f.SetColWidth(sheet, name, name, w); err != nil {
			return nil, err
		}
	}
	if err := f.SetPanes(sheet, &excelize.Panes{Freeze: true, YSplit: 1, TopLeftCell: "A2", ActivePane: "bottomLeft"}); err != nil {
		return nil, err
	}
	for ref, list := range map[string][]string{"E2:E1000": {"Instructor", "Staff"}, "F2:G1000": {"Yes", "No"}} {
		dv := excelize.NewDataValidation(true)
		dv.SetSqref(ref)
		if err := dv.SetDropList(list); err != nil {
			return nil, err
		}
		if err := f.AddDataValidation(sheet, dv); err != nil {
			return nil, err
		}
	}
	buf, err := f.WriteToBuffer()
	if err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// WriteInstructorPackage streams the custom template if one exists; otherwise (or on any storage error, so the
// download never breaks) the package directory as a zip as a zip (below "course-id-course-name/" unless it already has that folder).
func (s *Service) WriteInstructorPackage(w io.Writer) error {
	if s.storage != nil {
		rc, _, err := s.storage.Get(context.Background(), port.CourseTemplateKey)
		if err == nil {
			defer func() { _ = rc.Close() }()
			_, err = io.Copy(w, rc)
			return err
		}
		if !errors.Is(err, domain.ErrNotFound) {
			slog.Error("custom course template unavailable, serving the default", "error", err)
		}
	}
	info, err := os.Stat(s.packageDir)
	if err != nil {
		return fmt.Errorf("instructor package directory %q is not available: %w", s.packageDir, err)
	}
	if !info.IsDir() {
		return fmt.Errorf("instructor package path %q is not a directory", s.packageDir)
	}
	// A folder that already holds course-id-course-name/ is zipped as-is; a bare course folder gets the wrapper.
	prefix := ZipRoot
	if fi, err := os.Stat(path.Join(s.packageDir, ZipRoot)); err == nil && fi.IsDir() {
		prefix = ""
	}
	zw := zip.NewWriter(w)
	root := os.DirFS(s.packageDir)
	err = fs.WalkDir(root, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if p == "." {
			return nil
		}
		name := path.Join(prefix, p)
		fi, err := d.Info()
		if err != nil {
			return err
		}
		if d.IsDir() {
			_, err := zw.CreateHeader(&zip.FileHeader{Name: name + "/", Method: zip.Store, Modified: fi.ModTime()})
			return err
		}
		if !fi.Mode().IsRegular() {
			return nil
		}
		method := zip.Deflate
		if strings.HasSuffix(strings.ToLower(p), ".pdf") {
			method = zip.Store
		}
		ew, err := zw.CreateHeader(&zip.FileHeader{Name: name, Method: method, Modified: fi.ModTime()})
		if err != nil {
			return err
		}
		f, err := root.Open(p)
		if err != nil {
			return err
		}
		defer f.Close()
		_, err = io.Copy(ew, f)
		return err
	})
	if err != nil {
		_ = zw.Close()
		return err
	}
	return zw.Close()
}
