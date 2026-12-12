import type { Role } from '../auth/types'

/**
 * Content of the in-app User Guide. Edit text and image paths here; the pages only render it.
 * Screenshots live in `public/guide/` and are referenced by their public path.
 *
 * `audience` is the lowest role the item is written for. A user sees every item whose audience is their own
 * role or below (staff < instructor < admin < super admin) — see `access.ts`.
 */

export interface GuideStep {
  title: string
  /** One short sentence, only when the title is not enough. */
  text?: string
  /** Optional short list under the step. */
  bullets?: string[]
  /** Public path of the screenshot, e.g. `/guide/import-courses-1.webp`. */
  image?: string
}

export interface Guide {
  slug: string
  title: string
  /** At most one short sentence. */
  summary: string
  group: GuideGroupId
  audience: Role
  steps: GuideStep[]
}

export type GuideGroupId = 'setup' | 'curriculum' | 'teach' | 'collect'

/** Journey order: groups and the guides inside them are shown in this order. */
export const GUIDE_GROUPS: readonly { id: GuideGroupId; title: string }[] = [
  { id: 'setup', title: 'Set up the system' },
  { id: 'curriculum', title: 'Manage a curriculum' },
  { id: 'teach', title: 'Teach a course' },
  { id: 'collect', title: 'Collect portfolios' },
]

const img = (name: string) => `/guide/${name}.webp`

export const GUIDES: readonly Guide[] = [
  // ---- Set up the system (super admin)
  {
    slug: 'create-department-curriculum',
    title: 'Create a department and curriculum',
    summary: 'Add the department first, then the curriculum that belongs to it.',
    group: 'setup',
    audience: 'super_admin',
    steps: [
      {
        title: 'Open Departments',
        text: 'Click Departments, then Add New Department.',
        image: img('create-department-curriculum-1'),
      },
      {
        title: 'Add the department',
        text: 'Enter a code and a name, then click Create Department.',
        image: img('create-department-curriculum-2'),
      },
      {
        title: 'Go to Curriculums',
        text: 'The new department is saved. Click Curriculums in the menu.',
        image: img('create-department-curriculum-3'),
      },
      { title: 'Open Add New Curriculum', image: img('create-department-curriculum-4') },
      {
        title: 'Add the curriculum',
        text: 'Enter a code and a name, choose the department, then click Create Curriculum.',
        image: img('create-department-curriculum-5'),
      },
      {
        title: 'Check the result',
        text: 'The curriculum appears under its department.',
        image: img('create-department-curriculum-6'),
      },
    ],
  },
  {
    slug: 'set-institution-names',
    title: 'Set institution names and course template',
    summary: 'Names printed on every portfolio, and the folder template instructors download.',
    group: 'setup',
    audience: 'super_admin',
    steps: [
      {
        title: 'Enter the institution names',
        text: 'In System Config, fill in the university and school names, then click Save.',
        image: img('set-institution-names-1'),
      },
      {
        title: 'Check the course template',
        text: 'Download the current template to see what instructors receive. Upload your own .zip only if you need to replace it.',
        image: img('set-institution-names-2'),
      },
    ],
  },
  {
    slug: 'add-curriculum-admin',
    title: 'Add a curriculum admin',
    summary: 'Create the Admin account and limit it to the curriculum they run.',
    group: 'setup',
    audience: 'super_admin',
    steps: [
      {
        title: 'Open Users Management',
        text: 'Choose the department, then click Add New User.',
        image: img('add-curriculum-admin-1'),
      },
      {
        title: 'Create the admin',
        text: 'Enter the Chula email and set Role to Admin. Under Admin scope, tick the department and untick curriculums they should not manage.',
        image: img('add-curriculum-admin-2'),
      },
      {
        title: 'Check the result',
        text: 'The list starts filtered to Admin and Staff. Their name appears after their first sign-in.',
        image: img('add-curriculum-admin-3'),
      },
    ],
  },

  // ---- Manage a curriculum (admin)
  {
    slug: 'add-staff',
    title: 'Add curriculum-wide staff',
    summary: 'Staff can download every portfolio in the curriculum, including courses added later.',
    group: 'curriculum',
    audience: 'admin',
    steps: [
      { title: 'Open Users Management', text: 'Click Add New User.', image: img('add-staff-1') },
      {
        title: 'Create the staff account',
        text: 'Enter the Chula email and set Role to Staff. Under Curriculum access, tick the department and untick curriculums that do not apply.',
        image: img('add-staff-2'),
      },
      { title: 'Check the result', image: img('add-staff-3') },
    ],
  },
  {
    slug: 'upload-cover',
    title: 'Upload a curriculum cover',
    summary: 'The cover becomes page 1 of every portfolio. Upload it before instructors do.',
    group: 'curriculum',
    audience: 'admin',
    steps: [
      { title: 'Open Cover Page', text: 'Find your curriculum and click Upload Cover PDF.', image: img('upload-cover-1') },
      {
        title: 'Choose the PDF and save',
        text: 'A4 PDF, max 20 MB. Keep the area just above the page centre light: the course code, name and semester are printed there.',
        image: img('upload-cover-2'),
      },
      { title: 'Check the result', image: img('upload-cover-3') },
      { title: 'Preview the cover', text: 'Download a copy if you need one.', image: img('upload-cover-4') },
    ],
  },
  {
    slug: 'import-courses',
    title: 'Import courses',
    summary: 'Set up a whole year in one go: the courses and who can upload or download each one.',
    group: 'curriculum',
    audience: 'admin',
    steps: [
      {
        title: 'Open Course Management',
        text: 'Check the Department, Curriculum and Academic year, then click Add/Import courses.',
        image: img('import-courses-1'),
      },
      {
        title: 'Download the template',
        text: 'Start from the blank template so the columns are right.',
        image: img('import-courses-2'),
      },
      {
        title: 'Fill in the spreadsheet',
        text: 'One row per course and person. Include every course of the year: courses missing from the file are removed.',
        bullets: [
          'course id, course name, semester (1, 2 or 3 for Summer)',
          'user email (@chula.ac.th), user role (Instructor or Staff)',
          'upload permission, download permission (Yes or No)',
          'Leave the user columns empty to create a course with nobody assigned',
        ],
      },
      {
        title: 'Choose your file',
        text: 'Drop the .xlsx or .csv file (max 5 MB) into the window.',
        image: img('import-courses-2'),
      },
      {
        title: 'Read the preview',
        text: 'Nothing is saved yet. Fix any errors and choose the file again.',
        image: img('import-courses-3'),
      },
      { title: 'Import', text: 'Click Import courses and permissions.', image: img('import-courses-4') },
      {
        title: 'Check the result',
        text: 'Each course shows how many users can upload or download it.',
        image: img('import-courses-5'),
      },
    ],
  },
  {
    slug: 'adjust-access',
    title: 'Check and adjust course access',
    summary: 'See who has access, add a late course and assign its instructor.',
    group: 'curriculum',
    audience: 'admin',
    steps: [
      {
        title: 'See who has access',
        text: 'Click a course row in Course Management to expand it.',
        image: img('adjust-access-1'),
      },
      {
        title: 'Add a late course',
        text: 'Add one row to your spreadsheet and import it again. Keep every other row.',
        image: img('adjust-access-2'),
      },
      {
        title: 'Open the new course',
        text: 'A course with nobody assigned is amber. Click No instructors assigned.',
        image: img('adjust-access-3'),
      },
      { title: 'Click Assign instructor or staff', image: img('adjust-access-4') },
      {
        title: 'Assign the person',
        text: 'Pick the user and what they can do, then click Assign user.',
        image: img('adjust-access-5'),
      },
      {
        title: 'Check the result',
        text: 'Add the same person to your spreadsheet too: the next import removes access that is not in the file.',
        image: img('adjust-access-6'),
      },
    ],
  },

  // ---- Teach a course (instructor)
  {
    slug: 'find-course',
    title: 'Find your course',
    summary: 'Course Portfolios lists the courses assigned to you.',
    group: 'teach',
    audience: 'instructor',
    steps: [
      {
        title: 'Open Course Portfolios',
        text: 'Check the Department, Curriculum and Academic year.',
        image: img('find-course-1'),
      },
      {
        title: 'Search, filter and sort',
        text: 'Search by course ID or name, use the funnel next to Semester, or click a column title to sort.',
        image: img('find-course-2'),
      },
    ],
  },
  {
    slug: 'upload-course-folder',
    title: 'Upload a course folder',
    summary: 'Fill in the folder template, upload it and get your course portfolio PDF.',
    group: 'teach',
    audience: 'instructor',
    steps: [
      {
        title: 'Download the folder template',
        text: 'Click Download folder template, unzip it and rename the folder to your course.',
        image: img('upload-course-folder-1'),
      },
      {
        title: 'Fill in the folders',
        text: 'Use the exact file names. Delete the placeholder files you do not use.',
        bullets: [
          '01-meta: metadata.xlsx (required)',
          '02-textbook, 10-lectures, 20-assignments, 30-quizzes, 40-exams (optional)',
          '90-grades: overall-grades.pdf (required)',
          'No sub-folders; every file must be a real PDF',
        ],
      },
      { title: 'Open the upload window', text: 'Click the cloud icon on your course row.', image: img('upload-course-folder-1') },
      {
        title: 'Choose your folder',
        text: 'Drag the folder in, or click Choose folder. Upload the folder itself, not a .zip.',
        image: img('upload-course-folder-2'),
      },
      { title: 'Upload', text: 'Click Upload and generate PDF.', image: img('upload-course-folder-3') },
      {
        title: 'Wait for processing',
        text: 'This usually takes a minute or two. The page refreshes by itself.',
        image: img('upload-course-folder-4'),
      },
      {
        title: 'Download your portfolio',
        text: 'When the status is Generated, download and check it. To change something, upload the folder again.',
        image: img('upload-course-folder-5'),
      },
    ],
  },

  // ---- Collect portfolios (staff)
  {
    slug: 'download-portfolios',
    title: 'Download portfolio PDFs',
    summary: 'Get every generated portfolio of your curriculum in one zip.',
    group: 'collect',
    audience: 'staff',
    steps: [
      {
        title: 'Open Course Portfolios',
        text: 'You see every course in your curriculum. The green icon downloads one PDF.',
        image: img('download-portfolios-1'),
      },
      {
        title: 'Select courses and download',
        text: 'Tick the header box, then click Download portfolio PDFs.',
        image: img('download-portfolios-2'),
      },
      {
        title: 'Open the zip',
        text: 'Courses without a generated PDF are skipped. Download again later to collect the rest.',
        image: img('download-portfolios-3'),
      },
    ],
  },
]

// ---------------------------------------------------------------------------------------------------------------
// Troubleshooting

export type IssueCategoryId = 'access' | 'upload' | 'status' | 'download' | 'import' | 'courses' | 'covers' | 'users'

export const ISSUE_CATEGORIES: readonly { id: IssueCategoryId; title: string }[] = [
  { id: 'access', title: 'Sign-in and access' },
  { id: 'upload', title: 'Uploading' },
  { id: 'status', title: 'Status and problem reports' },
  { id: 'download', title: 'Downloading' },
  { id: 'import', title: 'Course import' },
  { id: 'courses', title: 'Courses and access' },
  { id: 'covers', title: 'Covers' },
  { id: 'users', title: 'Users and organisation' },
]

export interface Issue {
  id: string
  /** What the user sees (an error message or a symptom). */
  title: string
  category: IssueCategoryId
  audience: Role
  /** Extra search words: error codes and everyday terms. Not shown. */
  keywords?: string
  /** What it means. */
  cause: string
  /** What to do. */
  fix: string[]
  /** Public path of a screenshot. */
  image?: string
}

const FIX_METADATA = 'Open 01-meta/metadata.xlsx, go to the sheet and cell named in the message, and correct it.'
const REUPLOAD = 'Click Re-upload course folder.'

export const ISSUES: readonly Issue[] = [
  // ---- Sign-in and access
  {
    id: 'access-denied',
    title: 'Access Denied: Insufficient Permissions',
    keywords: 'permission sign in login google gmail',
    category: 'access',
    audience: 'staff',
    cause: 'Your Google sign-in worked, but your email is not registered in ABET, or you used a personal Gmail account.',
    fix: [
      'Sign out of Google and sign in again with your @chula.ac.th account.',
      'Still refused? Ask your admin to add your email in Users Management.',
    ],
    image: img('issue-access-denied'),
  },
  {
    id: 'sign-in-failed',
    title: 'Sign-in Failed: Something went wrong',
    keywords: 'login error cookies',
    category: 'access',
    audience: 'staff',
    cause: 'The Google sign-in was interrupted, for example a closed window, a slow network or blocked cookies.',
    fix: [
      'Click Back to Login and try again.',
      'Allow cookies for the site, or try a private window.',
      'If it keeps failing, contact the system administrator.',
    ],
    image: img('issue-sign-in-failed'),
  },
  {
    id: 'session-expired',
    title: 'I was sent back to the sign-in page',
    keywords: 'logged out session timeout expired',
    category: 'access',
    audience: 'staff',
    cause: 'Your session expired. Sessions last about 12 hours.',
    fix: ['Sign in again. You return to the page you were on.'],
  },
  {
    id: 'menu-missing',
    title: 'A menu page is missing, or a link opens Course Portfolios',
    keywords: 'redirect permission role',
    category: 'access',
    audience: 'staff',
    cause:
      'Your role cannot use that page. Instructors and staff see Course Portfolios only; admins also see Course Management, Cover Page and Users Management.',
    fix: ['Check your role under your name at the bottom of the menu.', 'If you need more access, ask your Super Admin.'],
  },
  {
    id: 'page-not-found',
    title: '404: Page not found',
    keywords: '404 not found link',
    category: 'access',
    audience: 'staff',
    cause: 'The link is wrong or out of date.',
    fix: ['Click Back to Course Portfolios and use the menu.'],
    image: img('issue-page-not-found'),
  },
  {
    id: 'course-missing',
    title: 'My course is not in the list',
    keywords: 'not listed missing not found assigned',
    category: 'access',
    audience: 'instructor',
    cause: 'Another academic year or curriculum is selected, a semester filter is on, or you are not assigned to the course.',
    fix: [
      'Check Department, Curriculum and Academic year at the top.',
      'Clear the Semester filter and the search box.',
      'Still missing? Ask your admin to assign you in Course Management.',
    ],
  },

  // ---- Uploading
  {
    id: 'not-a-folder',
    title: 'Please upload the course folder, not a file',
    keywords: 'zip file folder upload',
    category: 'upload',
    audience: 'instructor',
    cause: 'You chose a .zip file or loose files. The system needs the folder itself and zips it for you.',
    fix: ['Click Choose folder and select the whole course folder, or drag the folder onto the upload area.'],
  },
  {
    id: 'empty-folder',
    title: 'The selected folder has no files to upload',
    keywords: 'empty folder upload',
    category: 'upload',
    audience: 'instructor',
    cause: 'The folder is empty, or you picked the wrong one.',
    fix: ['Choose the course folder that contains 01-meta, 90-grades and the other folders.'],
  },
  {
    id: 'too-large',
    title: 'This upload is over the limit',
    keywords: 'size limit 300 MB folder 2000 files',
    category: 'upload',
    audience: 'instructor',
    cause: 'The folder is bigger than the upload limit (300 MB by default, at most 2000 files).',
    fix: [
      'Compress large scans, for example with Reduce file size when saving the PDF.',
      'Remove videos and duplicate files, then upload again.',
    ],
  },
  {
    id: 'no-upload-button',
    title: 'There is no upload (cloud) button on my course',
    keywords: 'cloud icon permission download-only',
    category: 'upload',
    audience: 'instructor',
    cause: 'You have Download-only access to that course.',
    fix: ['Ask your admin to change your permission to Upload & Download.'],
  },
  {
    id: 'network-error',
    title: 'Network error. Check your connection and try again',
    keywords: 'connection offline',
    category: 'upload',
    audience: 'staff',
    cause: 'The connection dropped during the action.',
    fix: ['Reconnect, or switch network, and repeat the action.'],
  },

  // ---- Status and problem reports
  {
    id: 'statuses',
    title: 'What do the statuses mean?',
    keywords: 'no files processing generated failed',
    category: 'status',
    audience: 'instructor',
    cause:
      'No Files: nothing uploaded yet. Processing: queued or being built. Generated: the PDF is ready. Failed: the course folder has problems; the number is the error count.',
    fix: ['For Failed, click the red badge to see the problems.'],
    image: img('issue-statuses'),
  },
  {
    id: 'failed',
    title: 'Status is Failed: Problems found in the course folder',
    keywords: 'problems errors report re-upload suggested fix',
    category: 'status',
    audience: 'instructor',
    cause: 'The course folder did not pass the checks, or the PDF build failed, so no PDF was generated.',
    fix: [
      'Click the red Failed badge, then Expand All.',
      'Read each Suggested Fix. The Location tells you which file or sheet cell.',
      'Fix your folder, then click Re-upload course folder.',
    ],
    image: img('issue-problem-report'),
  },
  {
    id: 'processing-long',
    title: 'It has been Processing for a long time',
    keywords: 'slow stuck timeout BUILD_TIMEOUT',
    category: 'status',
    audience: 'instructor',
    cause:
      'Builds normally take a few minutes. Many uploads at once can queue. After 60 minutes the build stops with BUILD_TIMEOUT.',
    fix: [
      'Wait: the page updates by itself.',
      'If it turns Failed with BUILD_TIMEOUT, upload again.',
      'If it keeps happening, contact the system administrator.',
    ],
  },
  {
    id: 'code-missing',
    title: 'MISSING_FOLDER, MISSING_FILE',
    keywords: 'MISSING_FOLDER MISSING_FILE INCOMPLETE_DOCUMENT required',
    category: 'status',
    audience: 'instructor',
    cause: 'A required folder or file is missing: 01-meta, 90-grades, 01-meta/metadata.xlsx or 90-grades/overall-grades.pdf.',
    fix: ['Add the missing folder or file.', REUPLOAD],
  },
  {
    id: 'code-structure',
    title: 'UNEXPECTED_… folder or file, ZIP_ROOT, ZIP_TOO_LARGE, ZIP_INVALID',
    keywords:
      'UNEXPECTED_TOP_LEVEL_FOLDER UNEXPECTED_NESTED_FOLDER UNEXPECTED_TOP_LEVEL_FILE UNEXPECTED_FILE_OUTSIDE UNEXPECTED_NESTED_FILE ZIP_ROOT ZIP_TOO_LARGE ZIP_INVALID',
    category: 'status',
    audience: 'instructor',
    cause:
      'Extra folders, loose files, sub-folders inside a category folder, or an archive that is too large or cannot be opened.',
    fix: [
      'Remove extra folders and move loose files into their category folder. Keep at most two levels, e.g. 10-lectures/week01-part01.pdf.',
      'Keep it under 2000 files and 1 GB.',
      REUPLOAD,
    ],
  },
  {
    id: 'code-naming',
    title: 'UNEXPECTED_FILE_NAME, INVALID_PDF, INVALID_TEXT',
    keywords: 'UNEXPECTED_FILE_NAME INVALID_PDF INVALID_TEXT file name',
    category: 'status',
    audience: 'instructor',
    cause: 'A file name does not follow the pattern, or a .pdf file is corrupted, empty or not a real PDF.',
    fix: [
      'Rename files to the required pattern, e.g. week01-part01.pdf, asg01-instructions.pdf.',
      'Export corrupted PDFs again.',
      REUPLOAD,
    ],
  },
  {
    id: 'code-metadata',
    title: 'XLSX_…, COURSE_ID_MISMATCH, SO_…, LIST_EMPTY, SCHEDULE_…, ASSESSMENT_…, GRADING_…',
    keywords:
      'XLSX_UNREADABLE XLSX_SHEET_MISSING XLSX_COLUMN_MISSING XLSX_FIELD_EMPTY COURSE_ID_MISMATCH SO_COLUMN_INVALID SO_CELL_INVALID LIST_EMPTY SCHEDULE_WEEK_INVALID SCHEDULE_EMPTY ASSESSMENT_INVALID ASSESSMENT_SUM GRADING_INVALID GRADING_EMPTY GRADING_MULTIPLE excel grading',
    category: 'status',
    audience: 'instructor',
    cause:
      'metadata.xlsx cannot be opened, has a missing sheet or header, an empty or invalid value, a course_id that differs from the course, assessment percentages that do not total 100, or more than one grading method filled in (explain a mixed rule in Remarks on assessment).',
    fix: [
      FIX_METADATA,
      'Do not rename the sheets or header cells. The template contains metadataExample.xlsx to copy from.',
      REUPLOAD,
    ],
  },
  {
    id: 'code-build',
    title: 'BUILD_FAILED, BUILD_VALIDATION, BUILD_NO_OUTPUT, BUILD_TIMEOUT, QUEUE_UNAVAILABLE',
    keywords: 'BUILD_FAILED BUILD_VALIDATION BUILD_NO_OUTPUT BUILD_TIMEOUT QUEUE_UNAVAILABLE',
    category: 'status',
    audience: 'instructor',
    cause: 'The portfolio build service could not produce the PDF in time, or could not be reached.',
    fix: ['Check your folder against the template and upload again.', 'If it keeps happening, contact an administrator.'],
  },
  {
    id: 'old-format',
    title: 'OLD_PACKAGE_FORMAT, or uploads fail after the template was replaced',
    keywords: 'OLD_PACKAGE_FORMAT template changed custom',
    category: 'status',
    audience: 'instructor',
    cause: 'The folder was prepared from an older template. Only the metadata.xlsx layout is accepted.',
    fix: [
      'Download the folder template again and fill it in.',
      'Super Admins can use Restore default in System Config to go back to the built-in template.',
    ],
  },

  // ---- Downloading
  {
    id: 'none-generated',
    title: 'None of the selected courses have a generated portfolio PDF to download',
    keywords: 'download none skipped zip',
    category: 'download',
    audience: 'staff',
    cause: 'Only courses with status Generated have a PDF. Others are skipped.',
    fix: ['Select Generated courses only, or wait until instructors upload.', 'Download again later to collect the rest.'],
  },
  {
    id: 'no-download-button',
    title: 'There is no green download button',
    keywords: 'download green icon',
    category: 'download',
    audience: 'staff',
    cause: 'The PDF is not Generated yet, or you have Upload-only access to the course.',
    fix: ['Check the Status column.', 'If it is Generated, ask your admin for Download permission.'],
  },

  // ---- Course import
  {
    id: 'import-errors',
    title: 'N errors found: fix the file and choose it again',
    keywords: 'import xlsx csv row errors',
    category: 'import',
    audience: 'admin',
    cause:
      'Some rows break the rules, for example semester not 1, 2 or 3, an email domain that is not allowed, a role that is not Instructor or Staff, or a missing course id. Nothing was changed.',
    fix: ['Fix each listed row in your spreadsheet.', 'Click the bin icon and choose the file again. The preview is re-checked.'],
    image: img('issue-import-errors'),
  },
  {
    id: 'import-disabled',
    title: 'Import courses and permissions is greyed out',
    keywords: 'import button disabled',
    category: 'import',
    audience: 'admin',
    cause: 'The file still has errors, is still being checked, or no curriculum is selected.',
    fix: [
      'Fix the listed errors and choose the file again.',
      'Close the window, choose a curriculum at the top of Course Management, then click Add/Import courses again.',
    ],
  },
  {
    id: 'import-file-type',
    title: 'Please choose an .xlsx or .csv file, or the file is over 5 MB',
    keywords: 'xlsx csv xls size 5 mb',
    category: 'import',
    audience: 'admin',
    cause: 'Only .xlsx and .csv files up to 5 MB can be imported. Old .xls files and PDFs are not accepted.',
    fix: ['Save the file as .xlsx or CSV.', 'For a file over 5 MB, copy only the course rows into the blank template.'],
  },
  {
    id: 'import-columns',
    title: 'Missing column, or the file has no data rows',
    keywords: 'no data rows empty sheet cannot read mapping header',
    category: 'import',
    audience: 'admin',
    cause:
      'The whole file has a problem. Row 1 must have course id, course name and semester. The sheet used is the one named mapping, otherwise the first visible sheet.',
    fix: [
      'Start from the blank template and paste your rows under its header.',
      'Put the courses on the first sheet and do not password-protect the file.',
    ],
  },
  {
    id: 'import-error-after',
    title: 'An error appears after clicking Import',
    keywords: 'import failed permission scope',
    category: 'import',
    audience: 'admin',
    cause:
      'The server checks the file and your permission again. Nothing was changed. Common causes are a curriculum outside your scope, a dropped connection, or data that changed since the preview.',
    fix: [
      'Choose the file again to get a fresh preview, then click Import.',
      'If you have no permission, ask a Super Admin to add the curriculum to your scope.',
    ],
  },
  {
    id: 'import-removed-access',
    title: 'Access I gave by hand disappeared after an import',
    keywords: 'import removed manual hand assigned disappeared',
    category: 'import',
    audience: 'admin',
    cause: 'An import makes each course match the file. Anyone not on a row is removed.',
    fix: ['Add a row for them in the file and import again.'],
  },

  // ---- Courses and access
  {
    id: 'delete-course',
    title: 'Deleting a course: uploaded course folders will be lost',
    keywords: 'delete warning lost',
    category: 'courses',
    audience: 'admin',
    cause:
      'Deleting a course permanently removes its access list, uploaded course folder and generated PDF. This cannot be undone.',
    fix: ['Click Cancel unless you are sure.', 'To keep the PDF, download it first.'],
    image: img('issue-delete-course'),
  },
  {
    id: 'remove-user-no-confirm',
    title: 'Remove user from course has no confirmation',
    keywords: 'remove access',
    category: 'courses',
    audience: 'admin',
    cause: 'In Edit user permission, the button removes access immediately.',
    fix: ['If it was a mistake, use Assign instructor or staff to add the person again.'],
  },
  {
    id: 'default-row',
    title: 'I cannot edit a (default) row',
    keywords: 'default staff access',
    category: 'courses',
    audience: 'admin',
    cause:
      'Staff get Download on every course of the curriculums ticked in their account. It comes from the account, not the course.',
    fix: [
      'Edit the staff member in Users Management (Curriculum access).',
      'You can still assign the same person extra rights, such as Upload, on one course.',
    ],
  },
  {
    id: 'no-instructors',
    title: 'Amber row: No instructors assigned',
    keywords: 'amber unassigned',
    category: 'courses',
    audience: 'admin',
    cause: 'Nobody can upload this course yet.',
    fix: ['Click the amber label, then Assign instructor or staff.'],
  },

  // ---- Covers
  {
    id: 'cover-not-pdf',
    title: 'Please select a valid PDF file (.pdf)',
    keywords: 'cover pdf invalid',
    category: 'covers',
    audience: 'admin',
    cause: 'Only PDF files can be used as a cover.',
    fix: ['Export the cover as PDF and choose it again.'],
    image: img('issue-cover-invalid'),
  },
  {
    id: 'cover-too-large',
    title: 'Cover PDFs can be at most 20 MB',
    keywords: 'cover size 20 MB',
    category: 'covers',
    audience: 'admin',
    cause: 'The cover file is too large.',
    fix: ['Re-save the PDF with a smaller file size and upload it again.'],
  },
  {
    id: 'cover-old',
    title: 'I changed the cover but old PDFs still show the old one',
    keywords: 'cover old regenerate',
    category: 'covers',
    audience: 'admin',
    cause: 'The cover is added when a portfolio is generated, so only portfolios generated afterwards change.',
    fix: ['Ask instructors to upload their folder again, or upload the cover before the semester starts.'],
  },
  {
    id: 'cover-remove',
    title: 'What does Remove Cover do?',
    keywords: 'cover default',
    category: 'covers',
    audience: 'admin',
    cause: 'Future portfolios use the built-in default cover until you upload a new one.',
    fix: ['Upload a new cover when you are ready.'],
  },

  // ---- Users and organisation
  {
    id: 'users-empty',
    title: 'Users Management does not show instructors, or shows nobody',
    keywords: 'role filter nobody list',
    category: 'users',
    audience: 'admin',
    cause: 'The list starts filtered by role: admins see Staff only, Super Admins see Admin and Staff.',
    fix: ['Click Clear all, or change the Role filter.', 'Make sure the right Department is selected.'],
  },
  {
    id: 'name-is-email',
    title: 'A user name shows as their email',
    keywords: 'name google first sign-in',
    category: 'users',
    audience: 'admin',
    cause: 'Names come from Google the first time the person signs in.',
    fix: ['Nothing to do. The name appears after their first sign-in.'],
  },
  {
    id: 'protected-user',
    title: 'Protected lock icon: I cannot edit this user',
    keywords: 'lock cannot edit',
    category: 'users',
    audience: 'admin',
    cause: 'Admins can only create and edit Instructor and Staff accounts inside their scope.',
    fix: ['Ask your Super Admin to change Admin or Super Admin accounts.'],
  },
  {
    id: 'own-role',
    title: 'You cannot change your own role',
    keywords: 'self delete role',
    category: 'users',
    audience: 'super_admin',
    cause: 'Nobody can change their own role or delete themselves.',
    fix: ['Ask another Super Admin.'],
  },
  {
    id: 'cannot-delete-org',
    title: 'A department or curriculum cannot be deleted',
    keywords: 'delete department curriculum referenced',
    category: 'users',
    audience: 'super_admin',
    cause: 'It is still in use: a department with curriculums or users, or a curriculum with courses or users.',
    fix: ['Move or delete what uses it first, then delete it.'],
  },
]

// ---------------------------------------------------------------------------------------------------------------
// Reference

export interface ReferenceTable {
  columns: string[]
  rows: string[][]
}

export interface ReferenceSection {
  id: string
  title: string
  audience: Role
  table?: ReferenceTable
  notes?: string[]
  /** Glossary entries. */
  terms?: { term: string; definition: string }[]
}

const YES = 'Yes'
const NO = '-'

export const REFERENCE: readonly ReferenceSection[] = [
  {
    id: 'pages',
    title: 'Who sees which page',
    audience: 'staff',
    table: {
      columns: ['Page', 'Super admin', 'Admin', 'Instructor', 'Staff'],
      rows: [
        ['Course Portfolios', 'All curriculums', 'Own curriculums', 'Assigned courses', 'Curriculum access and assigned courses'],
        ['Course Management', 'All curriculums', 'Own curriculums', NO, NO],
        ['Cover Page', 'All curriculums', 'Own curriculums', NO, NO],
        ['Users Management', 'All users', 'Instructors and staff in scope', NO, NO],
        ['Departments', YES, NO, NO, NO],
        ['Curriculums', YES, NO, NO, NO],
        ['System Config', YES, NO, NO, NO],
        ['User Guide', YES, YES, YES, YES],
      ],
    },
  },
  {
    id: 'permissions',
    title: 'Course permissions',
    audience: 'admin',
    table: {
      columns: ['Permission', 'Upload course folder', 'Download PDF'],
      rows: [
        ['Upload & Download', YES, YES],
        ['Upload', YES, NO],
        ['Download', NO, YES],
      ],
    },
    notes: [
      'Admins can upload and download every course in their curriculums.',
      'Staff get Download on every course of their curriculum access. This is the (default) row.',
    ],
  },
  {
    id: 'folders',
    title: 'Course folder names',
    audience: 'instructor',
    table: {
      columns: ['Folder', 'Files (exact names)', 'Needed'],
      rows: [
        ['01-meta', 'metadata.xlsx', 'Required'],
        ['02-textbook', 'textbook-part01.pdf, textbook-part02.pdf, ...', 'Optional'],
        ['10-lectures', 'week01-part01.pdf, week01-part02.pdf, week02-part01.pdf, ...', 'Optional'],
        [
          '20-assignments',
          'asg01-instructions.pdf, asg01-high.pdf, asg01-average.pdf, asg01-low.pdf, asg01-scores.pdf, ... or asg-all-scores.pdf',
          'Optional',
        ],
        ['30-quizzes', 'quiz01-instructions.pdf, quiz01-high.pdf, ... (same pattern), or quiz-all-scores.pdf', 'Optional'],
        ['40-exams', 'midterm-instructions.pdf, midterm-high.pdf, ... and the same with final-', 'Optional'],
        ['90-grades', 'overall-grades.pdf', 'Required'],
      ],
    },
    notes: [
      'NN is always two digits: week01, asg05.',
      'instructions = task, solution and rubric. high, average, low = sample student work. scores = the whole class scores.',
      'Delete the placeholder files you do not use. No sub-folders inside these folders. Every file must be a real PDF.',
      'A missing optional folder or an incomplete assignment, quiz or exam only gives a warning. The PDF is still built.',
    ],
  },
  {
    id: 'metadata',
    title: 'metadata.xlsx sheets',
    audience: 'instructor',
    table: {
      columns: ['Sheet', 'What to fill in'],
      rows: [
        [
          'course-info',
          'Required: course_id (must be this course), course_credits, required_or_elective, course_description. Also in the sheet: course_name, semester, prerequisites, corequisites, concurrent.',
        ],
        ['CLO-SO', 'One row per CLO: CLO No., CLO Description, and S, M, W or empty under SO1 to SO7.'],
        ['instructors, topics', 'At least one entry each.'],
        ['schedule', 'Week as a whole number (1, 2, not "Week 1") and Topic.'],
        ['materials', 'Textbooks and materials. May be empty.'],
        ['assessment', 'Assessment Type and a whole-number Percentage. The total must be 100.'],
        [
          'grading',
          'Fill in one method only: A-F thresholds, Norm-referenced = Yes, or the S/U thresholds. Explain a mixed rule in Remarks on assessment (row 17).',
        ],
      ],
    },
    notes: [
      'Do not rename the sheets or header cells.',
      'The template also contains metadataExample.xlsx, a filled-in example to copy from.',
    ],
  },
  {
    id: 'glossary',
    title: 'Glossary',
    audience: 'staff',
    terms: [
      {
        term: 'ABET',
        definition:
          'The accreditation body for engineering, computing and applied science programmes. This system collects the evidence it reviews.',
      },
      { term: 'Course portfolio', definition: "The PDF built from a course's documents for one semester." },
      { term: 'Course folder', definition: 'The folder you fill in from the template and upload.' },
      { term: 'Folder template', definition: 'course-template.zip: the folders plus 01-meta/metadata.xlsx.' },
      { term: 'Cover', definition: 'The standard first page shared by every course in a curriculum.' },
      { term: 'Curriculum admin', definition: 'A user with the Admin role whose Admin scope is one curriculum.' },
      { term: 'Admin scope', definition: 'The curriculums an Admin manages.' },
      { term: 'Curriculum access', definition: 'For staff: the curriculums whose portfolios they can download.' },
      {
        term: '(default)',
        definition: "Course access that comes from the user's account (staff curriculum access), not from the course.",
      },
      {
        term: 'CLO / SO',
        definition: 'Course Learning Outcome / ABET Student Outcome, mapped S (strong), M (medium) or W (weak) in metadata.xlsx.',
      },
    ],
  },
]
