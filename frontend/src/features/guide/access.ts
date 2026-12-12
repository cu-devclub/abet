import type { Role } from '../auth/types'
import {
  GUIDE_GROUPS,
  GUIDES,
  ISSUE_CATEGORIES,
  ISSUES,
  REFERENCE,
  type Guide,
  type GuideGroupId,
  type Issue,
  type IssueCategoryId,
  type ReferenceSection,
} from './content'

/**
 * Each role sees the guides written for its own level and every level below it:
 * staff < instructor < admin < super admin. This matches what each role can actually do:
 * - admins also work with courses (upload and download) in their curriculum, so they get the instructor and staff guides;
 * - instructors can be given Download on a course (Upload & Download, or Download only), so they get the staff guide.
 */
const RANK: Record<Role, number> = { staff: 0, instructor: 1, admin: 2, super_admin: 3 }

export const canSee = (role: Role, audience: Role): boolean => RANK[audience] <= RANK[role]

export const guidesFor = (role: Role): Guide[] => GUIDES.filter((g) => canSee(role, g.audience))

export const issuesFor = (role: Role): Issue[] => ISSUES.filter((i) => canSee(role, i.audience))

export const findGuide = (role: Role, slug: string): Guide | undefined => guidesFor(role).find((g) => g.slug === slug)

/** Visible guides grouped in journey order; empty groups are left out. */
export function guideGroupsFor(role: Role): { id: GuideGroupId; title: string; guides: Guide[] }[] {
  const visible = guidesFor(role)
  return GUIDE_GROUPS.map((group) => ({ ...group, guides: visible.filter((g) => g.group === group.id) })).filter(
    (g) => g.guides.length > 0,
  )
}

export const referenceFor = (role: Role): ReferenceSection[] => REFERENCE.filter((r) => canSee(role, r.audience))

/** Everything a search can match for one issue (case-insensitive). */
const searchText = (issue: Issue): string =>
  [
    issue.title,
    issue.cause,
    ...issue.fix,
    issue.keywords ?? '',
    ISSUE_CATEGORIES.find((c) => c.id === issue.category)?.title ?? '',
  ]
    .join(' ')
    .toLowerCase()

/** Every word of the query must appear somewhere in the issue (title, text, keywords or error codes). */
export const matchesIssue = (issue: Issue, query: string): boolean => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = searchText(issue)
  return words.every((w) => text.includes(w))
}

/** Visible issues grouped by category, narrowed by the search query; empty categories are left out. */
export function issueCategoriesFor(role: Role, query = ''): { id: IssueCategoryId; title: string; issues: Issue[] }[] {
  const visible = issuesFor(role).filter((i) => matchesIssue(i, query))
  return ISSUE_CATEGORIES.map((c) => ({ ...c, issues: visible.filter((i) => i.category === c.id) })).filter(
    (c) => c.issues.length > 0,
  )
}
