package handler

import (
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"

	"abet/main-service/internal/core/port"
)

// TemplateHandler serves the downloadable templates (any authenticated user).
type TemplateHandler struct {
	templates port.TemplateService
}

func NewTemplateHandler(templates port.TemplateService) *TemplateHandler {
	return &TemplateHandler{templates: templates}
}

func (h *TemplateHandler) Register(rg *gin.RouterGroup) {
	rg.GET("/templates/instructor-package.zip", h.InstructorPackage)
	rg.GET("/templates/course-instructor-mapping.csv", h.MappingCSV)
	rg.GET("/templates/course-instructor-mapping.xlsx", h.mappingXLSX(false, "course-instructor-mapping.xlsx"))
	rg.GET("/templates/course-instructor-mapping-example.xlsx", h.mappingXLSX(true, "course-instructor-mapping-example.xlsx"))
}

func (h *TemplateHandler) InstructorPackage(c *gin.Context) {
	hdr := c.Writer.Header()
	hdr.Set("Content-Type", "application/zip")
	hdr.Set("Content-Disposition", contentDisposition("attachment", "course-template.zip"))
	hdr.Set("Cache-Control", "private, no-store")
	c.Status(http.StatusOK)
	if err := h.templates.WriteInstructorPackage(c.Writer); err != nil {
		slog.ErrorContext(c.Request.Context(), "instructor package download failed", "error", err)
	}
}

func (h *TemplateHandler) MappingCSV(c *gin.Context) {
	hdr := c.Writer.Header()
	hdr.Set("Content-Disposition", contentDisposition("attachment", "course-instructor-mapping.csv"))
	hdr.Set("Cache-Control", "private, no-store")
	c.Data(http.StatusOK, "text/csv; charset=utf-8", h.templates.CourseMappingCSV())
}

const xlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

func (h *TemplateHandler) mappingXLSX(example bool, filename string) gin.HandlerFunc {
	return func(c *gin.Context) {
		data, err := h.templates.CourseMappingXLSX(example)
		if err != nil {
			writeError(c, err)
			return
		}
		c.Writer.Header().Set("Content-Disposition", contentDisposition("attachment", filename))
		c.Writer.Header().Set("Cache-Control", "private, no-store")
		c.Data(http.StatusOK, xlsxContentType, data)
	}
}
