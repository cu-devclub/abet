package http_test

import (
	"encoding/json"

	"github.com/google/uuid"
	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"

	"abet/main-service/internal/adapter/inbound/http/dto"
	"abet/main-service/internal/core/domain"
)

var _ = Describe("user DTOs: admin scope is curricula only", func() {
	parse := func(body string) dto.CreateUserRequest {
		var r dto.CreateUserRequest
		Expect(json.Unmarshal([]byte(body), &r)).To(Succeed())
		return r
	}

	It("accepts curriculum_ids and an empty legacy department_ids", func() {
		id := uuid.New()
		r := parse(`{"email":"a@chula.ac.th","role":"admin","admin_scope":{"department_ids":[],"curriculum_ids":["` + id.String() + `"]}}`)
		Expect(r.Validate()).To(Succeed())
		Expect(r.ToInput().AdminScope.CurriculumIDs).To(Equal([]uuid.UUID{id}))
	})

	It("rejects a non-empty department_ids with 400", func() {
		r := parse(`{"email":"a@chula.ac.th","role":"admin","admin_scope":{"department_ids":["` + uuid.NewString() + `"],"curriculum_ids":[]}}`)
		Expect(r.Validate()).To(MatchError(domain.ErrInvalidInput))
	})

	It("serialises the admin scope without departments", func() {
		u := &domain.User{ID: uuid.New(), Role: domain.RoleAdmin, AdminScope: &domain.AdminScope{Curricula: []domain.Ref{{ID: uuid.New(), Code: "CS-B"}}}}
		b, err := json.Marshal(dto.UserFromDomain(u, &domain.Actor{Role: domain.RoleSuperAdmin}))
		Expect(err).NotTo(HaveOccurred())
		Expect(string(b)).To(ContainSubstring(`"admin_scope":{"curricula":[`))
		Expect(string(b)).NotTo(ContainSubstring(`"departments"`))
	})
})
