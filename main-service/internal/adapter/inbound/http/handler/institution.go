package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"abet/main-service/internal/adapter/inbound/http/middleware"
	"abet/main-service/internal/core/port"
)

// InstitutionHandler serves the System Config institution names (super_admin only).
type InstitutionHandler struct {
	get port.GetInstitutionUseCase
	put port.PutInstitutionUseCase
}

func NewInstitutionHandler(get port.GetInstitutionUseCase, put port.PutInstitutionUseCase) *InstitutionHandler {
	return &InstitutionHandler{get: get, put: put}
}

func (h *InstitutionHandler) Register(rg *gin.RouterGroup) {
	rg.GET("/config/institution", h.Get)
	rg.PUT("/config/institution", h.Put)
}

type institutionBody struct {
	UniversityName string `json:"university_name"`
	SchoolName     string `json:"school_name"`
}

func (h *InstitutionHandler) Get(c *gin.Context) {
	in, err := h.get.Execute(c.Request.Context(), middleware.ActorFrom(c))
	if err != nil {
		writeError(c, err)
		return
	}
	c.JSON(http.StatusOK, institutionBody(in))
}

func (h *InstitutionHandler) Put(c *gin.Context) {
	var body institutionBody
	if err := c.ShouldBindJSON(&body); err != nil {
		badRequest(c, "invalid JSON body")
		return
	}
	in, err := h.put.Execute(c.Request.Context(), middleware.ActorFrom(c), port.Institution(body))
	if err != nil {
		writeError(c, err)
		return
	}
	c.JSON(http.StatusOK, institutionBody(in))
}
