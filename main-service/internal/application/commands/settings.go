package commands

import (
	"context"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"abet/main-service/internal/core/domain"
	"abet/main-service/internal/core/port"
)

const maxInstitutionNameLen = 200

// GetInstitutionHandler implements port.GetInstitutionUseCase (super_admin only).
type GetInstitutionHandler struct{ repo port.SettingsRepository }

var _ port.GetInstitutionUseCase = (*GetInstitutionHandler)(nil)

func NewGetInstitutionHandler(repo port.SettingsRepository) *GetInstitutionHandler {
	return &GetInstitutionHandler{repo: repo}
}

func (h *GetInstitutionHandler) Execute(ctx context.Context, actor *domain.Actor) (port.Institution, error) {
	if !actor.CanManageSystem() {
		return port.Institution{}, domain.ErrForbidden
	}
	return h.repo.GetInstitution(ctx)
}

// PutInstitutionHandler implements port.PutInstitutionUseCase (super_admin only).
type PutInstitutionHandler struct {
	repo port.SettingsRepository
	now  func() time.Time
}

var _ port.PutInstitutionUseCase = (*PutInstitutionHandler)(nil)

func NewPutInstitutionHandler(repo port.SettingsRepository) *PutInstitutionHandler {
	return &PutInstitutionHandler{repo: repo, now: func() time.Time { return time.Now().UTC() }}
}

func (h *PutInstitutionHandler) Execute(ctx context.Context, actor *domain.Actor, in port.Institution) (port.Institution, error) {
	if !actor.CanManageSystem() {
		return port.Institution{}, domain.ErrForbidden
	}
	in.UniversityName, in.SchoolName = strings.TrimSpace(in.UniversityName), strings.TrimSpace(in.SchoolName)
	for field, v := range map[string]string{"university_name": in.UniversityName, "school_name": in.SchoolName} {
		if utf8.RuneCountInString(v) > maxInstitutionNameLen {
			return port.Institution{}, fmt.Errorf("%w: %s must be at most %d characters", domain.ErrInvalidInput, field, maxInstitutionNameLen)
		}
	}
	if err := h.repo.SetInstitution(ctx, in, actor.UserID, h.now()); err != nil {
		return port.Institution{}, fmt.Errorf("save institution: %w", err)
	}
	return in, nil
}
