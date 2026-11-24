export const ADD_COURSE_TABS = [
  { id: 'single', label: 'Add one course' },
  { id: 'csv', label: 'Import from spreadsheet' },
] as const

export type AddCourseTab = (typeof ADD_COURSE_TABS)[number]['id']
