package port

import (
	"context"
	"time"

	"github.com/google/uuid"

	"abet/main-service/internal/core/domain"
)

// Institution holds the names printed on every portfolio (System Config, D30).
type Institution struct {
	UniversityName string
	SchoolName     string
}

// InstitutionReader is the read side used by the upload use case (missing settings = empty strings).
type InstitutionReader interface {
	GetInstitution(ctx context.Context) (Institution, error)
}

type SettingsRepository interface {
	InstitutionReader
	SetInstitution(ctx context.Context, in Institution, by uuid.UUID, at time.Time) error
}

type GetInstitutionUseCase interface {
	Execute(ctx context.Context, actor *domain.Actor) (Institution, error)
}

type PutInstitutionUseCase interface {
	Execute(ctx context.Context, actor *domain.Actor, in Institution) (Institution, error)
}
