package domain

import (
	"time"

	"github.com/google/uuid"
)

// AdminScope lists what an admin may manage (only meaningful for role=admin).
type AdminScope struct {
	Curricula []Ref
}

// User is a pre-provisioned account.
type User struct {
	ID           uuid.UUID
	Email        string
	Name         string
	PictureURL   string
	Role         Role
	DepartmentID *uuid.UUID
	Department   *Ref
	// Curricula are the user's curricula (may span several departments; DepartmentID is the home department).
	Curricula []Ref
	// AdminScope is non-nil only for role=admin.
	AdminScope  *AdminScope
	LastLoginAt *time.Time
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// ScopeInfo returns the fields scope checks need.
func (u *User) ScopeInfo() UserScopeInfo {
	return UserScopeInfo{UserID: u.ID, Role: u.Role, DepartmentID: u.DepartmentID, CurriculumIDs: u.curriculumIDs()}
}

func (u *User) curriculumIDs() []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(u.Curricula))
	for _, c := range u.Curricula {
		ids = append(ids, c.ID)
	}
	return ids
}
