package commands

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"

	"abet/main-service/internal/core/domain"
	"abet/main-service/internal/core/port"
)

// orgResolver validates department/curriculum/scope ids against the organisation repositories.
type orgResolver struct {
	depts port.DepartmentRepository
	currs port.CurriculumRepository
}

var errOnlyStaffCurricula = fmt.Errorf("%w: only staff can be assigned curricula", domain.ErrInvalidInput)

// resolvePlacement checks that the ids exist. The curricula may come from several departments (the department is only
// the user's home department); when the department is nil it is auto-filled if every curriculum shares one
// department. Duplicates are dropped.
func (o orgResolver) resolvePlacement(ctx context.Context, deptID *uuid.UUID, currIDs []uuid.UUID) (*uuid.UUID, []domain.Ref, error) {
	refs := []domain.Ref{}
	seen := map[uuid.UUID]bool{}
	var common *uuid.UUID // the shared department of all curricula, nil once they differ
	mixed := false
	for _, id := range currIDs {
		if seen[id] {
			continue
		}
		seen[id] = true
		c, err := o.currs.GetByID(ctx, id)
		if err != nil {
			return nil, nil, invalidIfNotFound(err, "curriculum not found")
		}
		switch {
		case common == nil && !mixed:
			d := c.DepartmentID
			common = &d
		case common != nil && *common != c.DepartmentID:
			common, mixed = nil, true
		}
		refs = append(refs, domain.Ref{ID: c.ID, Code: c.Code, Name: c.Name})
	}
	if deptID == nil && common != nil {
		deptID = common
	}
	if deptID != nil {
		if _, err := o.depts.GetByID(ctx, *deptID); err != nil {
			return nil, nil, invalidIfNotFound(err, "department not found")
		}
	}
	return deptID, refs, nil
}

// resolveScope turns scope ids into refs (deduplicated); unknown ids are a 400.
func (o orgResolver) resolveScope(ctx context.Context, in *port.AdminScopeInput) (*domain.AdminScope, error) {
	scope := &domain.AdminScope{Curricula: []domain.Ref{}}
	if in == nil {
		return scope, nil
	}
	seen := map[uuid.UUID]bool{}
	for _, id := range in.CurriculumIDs {
		if seen[id] {
			continue
		}
		seen[id] = true
		c, err := o.currs.GetByID(ctx, id)
		if err != nil {
			return nil, invalidIfNotFound(err, "admin_scope curriculum not found")
		}
		scope.Curricula = append(scope.Curricula, domain.Ref{ID: c.ID, Code: c.Code, Name: c.Name})
	}
	return scope, nil
}

// CreateUserHandler implements port.CreateUserUseCase.
type CreateUserHandler struct {
	users          port.UserRepository
	org            orgResolver
	allowedDomains []string
}

var _ port.CreateUserUseCase = (*CreateUserHandler)(nil)

func NewCreateUserHandler(users port.UserRepository, depts port.DepartmentRepository, currs port.CurriculumRepository, allowedDomains []string) *CreateUserHandler {
	return &CreateUserHandler{users: users, org: orgResolver{depts: depts, currs: currs}, allowedDomains: allowedDomains}
}

func (h *CreateUserHandler) Execute(ctx context.Context, actor *domain.Actor, in port.CreateUserInput) (*domain.User, error) {
	if !actor.CanManageUsers() {
		return nil, domain.ErrForbidden
	}
	email, err := domain.ValidateEmail(in.Email, h.allowedDomains)
	if err != nil {
		return nil, err
	}
	if !in.Role.Valid() {
		return nil, fmt.Errorf("%w: role must be one of super_admin, admin, instructor, staff", domain.ErrInvalidInput)
	}
	if !actor.CanAssignRole(in.Role) {
		return nil, domain.ErrForbidden
	}
	if in.AdminScope != nil {
		if in.Role != domain.RoleAdmin {
			return nil, fmt.Errorf("%w: admin_scope is only valid for role admin", domain.ErrInvalidInput)
		}
		if !actor.CanSetAdminScope() {
			return nil, domain.ErrForbidden
		}
	}
	if in.Role != domain.RoleStaff && len(in.CurriculumIDs) > 0 {
		return nil, errOnlyStaffCurricula
	}
	// An admin may only grant curricula inside their own scope.
	if !actor.CanGrantCurricula(in.CurriculumIDs) {
		return nil, domain.ErrForbidden
	}
	deptID, curricula, err := h.org.resolvePlacement(ctx, in.DepartmentID, in.CurriculumIDs)
	if err != nil {
		return nil, err
	}

	now := time.Now().UTC()
	u := &domain.User{
		ID: uuid.New(), Email: email, Role: in.Role, DepartmentID: deptID, Curricula: curricula,
		CreatedAt: now, UpdatedAt: now,
	}
	if in.Role == domain.RoleAdmin {
		if u.AdminScope, err = h.org.resolveScope(ctx, in.AdminScope); err != nil {
			return nil, err
		}
	}
	if !actor.CanManageUser(u.ScopeInfo()) {
		return nil, domain.ErrForbidden
	}
	if err := h.users.Create(ctx, u); err != nil {
		if errors.Is(err, domain.ErrConflict) {
			return nil, fmt.Errorf("%w: a user with this email already exists", domain.ErrConflict)
		}
		return nil, err
	}
	return h.users.GetByID(ctx, u.ID)
}

// UpdateUserHandler implements port.UpdateUserUseCase.
type UpdateUserHandler struct {
	users port.UserRepository
	org   orgResolver
}

var _ port.UpdateUserUseCase = (*UpdateUserHandler)(nil)

func NewUpdateUserHandler(users port.UserRepository, depts port.DepartmentRepository, currs port.CurriculumRepository) *UpdateUserHandler {
	return &UpdateUserHandler{users: users, org: orgResolver{depts: depts, currs: currs}}
}

func (h *UpdateUserHandler) Execute(ctx context.Context, actor *domain.Actor, in port.UpdateUserInput) (*domain.User, error) {
	if !actor.CanManageUsers() {
		return nil, domain.ErrForbidden
	}
	target, err := h.users.GetByID(ctx, in.ID)
	if err != nil {
		return nil, notFoundAs(err, "user not found")
	}
	// The caller must be allowed to manage the user as it is now ...
	if !actor.CanManageUser(target.ScopeInfo()) {
		return nil, domain.ErrForbidden
	}

	newRole := target.Role
	if in.Role != nil {
		if !in.Role.Valid() {
			return nil, fmt.Errorf("%w: role must be one of super_admin, admin, instructor, staff", domain.ErrInvalidInput)
		}
		newRole = *in.Role
	}
	if newRole != target.Role {
		if target.ID == actor.UserID {
			return nil, domain.ErrForbidden
		}
		if !actor.CanAssignRole(newRole) {
			return nil, domain.ErrForbidden
		}
	}
	if in.AdminScope != nil {
		if !actor.CanSetAdminScope() {
			return nil, domain.ErrForbidden
		}
		if newRole != domain.RoleAdmin {
			return nil, fmt.Errorf("%w: admin_scope is only valid for role admin", domain.ErrInvalidInput)
		}
	}

	deptID, currIDs := target.DepartmentID, make([]uuid.UUID, 0, len(target.Curricula))
	for _, c := range target.Curricula {
		currIDs = append(currIDs, c.ID)
	}
	if in.DepartmentID.Set {
		deptID = in.DepartmentID.Value // the home department only; it does not touch the curricula
	}
	if in.CurriculumIDs != nil {
		currIDs = *in.CurriculumIDs
	}
	if newRole != domain.RoleStaff {
		if in.CurriculumIDs != nil && len(*in.CurriculumIDs) > 0 {
			return nil, errOnlyStaffCurricula
		}
		currIDs = nil // only staff hold curricula; leaving staff drops them
	} else if in.CurriculumIDs != nil {
		// An admin may only add curricula inside their scope (ones the user already holds stay allowed) and cannot see,
		// so never removes, the user's curricula outside it.
		held := map[uuid.UUID]bool{}
		for _, c := range target.Curricula {
			held[c.ID] = true
		}
		for _, id := range currIDs {
			if !held[id] && !actor.CanGrantCurricula([]uuid.UUID{id}) {
				return nil, domain.ErrForbidden
			}
		}
		if actor.Role == domain.RoleAdmin {
			for _, c := range target.Curricula {
				if !actor.CanGrantCurricula([]uuid.UUID{c.ID}) {
					currIDs = append(currIDs, c.ID)
				}
			}
		}
	}
	deptID, curricula, err := h.org.resolvePlacement(ctx, deptID, currIDs)
	if err != nil {
		return nil, err
	}

	updated := &domain.User{
		ID: target.ID, Email: target.Email, Name: target.Name, PictureURL: target.PictureURL, Role: newRole,
		DepartmentID: deptID, Curricula: curricula, UpdatedAt: time.Now().UTC(),
	}
	if newRole == domain.RoleAdmin {
		switch {
		case in.AdminScope != nil:
			updated.AdminScope, err = h.org.resolveScope(ctx, in.AdminScope)
			if err != nil {
				return nil, err
			}
		case target.AdminScope != nil:
			updated.AdminScope = target.AdminScope
		default:
			updated.AdminScope = &domain.AdminScope{Curricula: []domain.Ref{}}
		}
	}
	// ... and as it would be afterwards (an admin may not move a user out of scope or promote it).
	if !actor.CanManageUser(updated.ScopeInfo()) {
		return nil, domain.ErrForbidden
	}
	if err := h.users.Update(ctx, updated); err != nil {
		return nil, notFoundAs(err, "user not found")
	}
	return h.users.GetByID(ctx, updated.ID)
}

// DeleteUserHandler implements port.DeleteUserUseCase.
type DeleteUserHandler struct {
	users port.UserRepository
}

var _ port.DeleteUserUseCase = (*DeleteUserHandler)(nil)

func NewDeleteUserHandler(users port.UserRepository) *DeleteUserHandler {
	return &DeleteUserHandler{users: users}
}

func (h *DeleteUserHandler) Execute(ctx context.Context, actor *domain.Actor, id uuid.UUID) error {
	if !actor.CanManageUsers() {
		return domain.ErrForbidden
	}
	if id == actor.UserID {
		return fmt.Errorf("%w: you cannot delete your own account", domain.ErrConflict)
	}
	target, err := h.users.GetByID(ctx, id)
	if err != nil {
		return notFoundAs(err, "user not found")
	}
	if !actor.CanManageUser(target.ScopeInfo()) {
		return domain.ErrForbidden
	}
	return notFoundAs(h.users.Delete(ctx, id), "user not found")
}
