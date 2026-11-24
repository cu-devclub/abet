package commands_test

import (
	"context"
	"strings"
	"time"

	"github.com/google/uuid"
	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"

	"abet/main-service/internal/application/commands"
	"abet/main-service/internal/core/domain"
	"abet/main-service/internal/core/port"
)

type fakeSettings struct {
	in  port.Institution
	by  uuid.UUID
	set int
}

func (f *fakeSettings) GetInstitution(context.Context) (port.Institution, error) { return f.in, nil }
func (f *fakeSettings) SetInstitution(_ context.Context, in port.Institution, by uuid.UUID, _ time.Time) error {
	f.in, f.by = in, by
	f.set++
	return nil
}

var _ = Describe("institution settings", func() {
	ctx := context.Background()
	super := &domain.Actor{UserID: uuid.New(), Role: domain.RoleSuperAdmin}
	var repo *fakeSettings
	BeforeEach(func() { repo = &fakeSettings{} })

	It("is super_admin only (403 for everyone else, nothing stored)", func() {
		for _, role := range []domain.Role{domain.RoleAdmin, domain.RoleInstructor, domain.RoleStaff} {
			a := &domain.Actor{UserID: uuid.New(), Role: role}
			_, err := commands.NewGetInstitutionHandler(repo).Execute(ctx, a)
			Expect(err).To(MatchError(domain.ErrForbidden))
			_, err = commands.NewPutInstitutionHandler(repo).Execute(ctx, a, port.Institution{UniversityName: "X"})
			Expect(err).To(MatchError(domain.ErrForbidden))
		}
		Expect(repo.set).To(BeZero())
	})
	It("trims, stores with the actor and returns the saved names", func() {
		out, err := commands.NewPutInstitutionHandler(repo).Execute(ctx, super, port.Institution{UniversityName: "  Chulalongkorn University ", SchoolName: " Faculty of Science "})
		Expect(err).NotTo(HaveOccurred())
		Expect(out).To(Equal(port.Institution{UniversityName: "Chulalongkorn University", SchoolName: "Faculty of Science"}))
		Expect(repo.by).To(Equal(super.UserID))
		got, _ := commands.NewGetInstitutionHandler(repo).Execute(ctx, super)
		Expect(got).To(Equal(out))
	})
	It("accepts empty values and exactly 200 characters, rejects 201", func() {
		put := commands.NewPutInstitutionHandler(repo)
		_, err := put.Execute(ctx, super, port.Institution{})
		Expect(err).NotTo(HaveOccurred())
		_, err = put.Execute(ctx, super, port.Institution{UniversityName: strings.Repeat("ก", 200)})
		Expect(err).NotTo(HaveOccurred())
		_, err = put.Execute(ctx, super, port.Institution{SchoolName: strings.Repeat("a", 201)})
		Expect(err).To(MatchError(domain.ErrInvalidInput))
		Expect(err.Error()).To(ContainSubstring("school_name"))
	})
})

var _ = Describe("build message course_info (payload v3)", func() {
	It("renders semester labels", func() {
		Expect(commands.SemesterLabel(1, 2026)).To(Equal("Semester 1 / 2026"))
		Expect(commands.SemesterLabel(2, 2026)).To(Equal("Semester 2 / 2026"))
		Expect(commands.SemesterLabel(3, 2026)).To(Equal("Summer / 2026"))
	})
})
