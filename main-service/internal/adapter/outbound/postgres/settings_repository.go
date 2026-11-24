package postgres

import (
	"context"
	"time"

	"github.com/google/uuid"

	"abet/main-service/internal/adapter/outbound/postgres/sqlc"
	"abet/main-service/internal/core/port"
)

const (
	settingUniversityName = "university_name"
	settingSchoolName     = "school_name"
)

type SettingsRepository struct {
	store *Store
}

var _ port.SettingsRepository = (*SettingsRepository)(nil)

func NewSettingsRepository(store *Store) *SettingsRepository {
	return &SettingsRepository{store: store}
}

func (r *SettingsRepository) GetInstitution(ctx context.Context) (port.Institution, error) {
	rows, err := r.store.q.ListSettings(ctx, []string{settingUniversityName, settingSchoolName})
	if err != nil {
		return port.Institution{}, mapErr("get institution", err)
	}
	var in port.Institution
	for _, row := range rows {
		switch row.Key {
		case settingUniversityName:
			in.UniversityName = row.Value
		case settingSchoolName:
			in.SchoolName = row.Value
		}
	}
	return in, nil
}

func (r *SettingsRepository) SetInstitution(ctx context.Context, in port.Institution, by uuid.UUID, at time.Time) error {
	return r.store.WithTx(ctx, func(q *sqlc.Queries) error {
		for k, v := range map[string]string{settingUniversityName: in.UniversityName, settingSchoolName: in.SchoolName} {
			err := q.UpsertSetting(ctx, sqlc.UpsertSettingParams{Key: k, Value: v, UpdatedAt: at, UpdatedBy: uuid.NullUUID{UUID: by, Valid: true}})
			if err != nil {
				return mapErr("set institution", err)
			}
		}
		return nil
	})
}
