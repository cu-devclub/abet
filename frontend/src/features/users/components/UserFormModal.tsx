import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { Field, NativeSelect, SmallLabel, TextInput } from '../../../components/ui/Field'
import { Modal } from '../../../components/ui/Modal'
import { useToast } from '../../../components/ui/useToast'
import { errorText } from '../../../app/queryClient'
import { displayName, plural } from '../../../lib/format'
import type { Curriculum } from '../../curricula/types'
import type { Department } from '../../departments/types'
import type { Me, Role, User } from '../../auth/types'
import { useCreateUser, useDeleteUser, useUpdateUser } from '../api'
import type { AdminScopeInput } from '../types'
import { CurriculumTree } from './CurriculumTree'

const ALL_ROLES: { value: Role; label: string }[] = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'staff', label: 'Staff' },
]

interface UserFormModalProps {
  /** `null` = create a new user. */
  user: User | null
  me: Me
  departments: Department[]
  curricula: Curriculum[]
  onClose: () => void
}

export function UserFormModal({ user, me, departments, curricula, onClose }: UserFormModalProps) {
  const isNew = user === null
  const viewerIsSuper = me.user.role === 'super_admin'
  const isSelf = user?.id === me.user.id
  const toast = useToast()
  const create = useCreateUser()
  const update = useUpdateUser()
  const remove = useDeleteUser()

  const [email, setEmail] = useState(user?.email ?? '')
  const [role, setRole] = useState<Role>(user?.role ?? (viewerIsSuper ? 'staff' : 'instructor'))
  const [departmentId, setDepartmentId] = useState(user?.department?.id ?? (isNew ? (departments[0]?.id ?? '') : ''))
  const [curriculumIds, setCurriculumIds] = useState<string[]>(user?.curricula.map((c) => c.id) ?? [])
  const [scopeCurricula, setScopeCurricula] = useState<string[]>(user?.admin_scope?.curricula.map((c) => c.id) ?? [])
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const roleOptions = viewerIsSuper ? ALL_ROLES : ALL_ROLES.filter((r) => r.value === 'instructor' || r.value === 'staff')
  // Staff curricula the editor cannot see (outside an admin's scope): the server keeps them, we only tell the user.
  const visibleIds = new Set(curricula.map((c) => c.id))
  const hiddenCurricula = role === 'staff' ? (user?.curricula ?? []).filter((c) => !visibleIds.has(c.id)).length : 0
  const showScope = viewerIsSuper && role === 'admin'

  const save = async () => {
    if (isNew && !email.trim()) {
      setError('Email is required.')
      return
    }
    setError('')
    const adminScope: AdminScopeInput | null = showScope ? { department_ids: [], curriculum_ids: scopeCurricula } : null
    const common = {
      role,
      department_id: departmentId || null,
      curriculum_ids: role === 'staff' ? curriculumIds : [],
    }
    try {
      if (isNew) {
        await create.mutateAsync({ email: email.trim(), ...common, admin_scope: adminScope })
        toast.success(`User ${email.trim().toLowerCase()} created.`)
      } else {
        await update.mutateAsync({ id: user.id, ...common, ...(viewerIsSuper ? { admin_scope: adminScope } : {}) })
        toast.success(`User ${displayName(user)} updated.`)
      }
      onClose()
    } catch (e) {
      setError(errorText(e))
    }
  }

  const doDelete = async () => {
    if (!user) return
    setConfirmDelete(false)
    try {
      await remove.mutateAsync(user.id)
      toast.info(`User ${displayName(user)} deleted.`)
      onClose()
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <>
      <Modal
        isOpen
        onClose={onClose}
        title={isNew ? 'Add New User' : `Edit User: ${displayName(user)}`}
        footer={
          <>
            {!isNew && !isSelf && (
              <Button variant="dangerGhost" icon={Trash2} onClick={() => setConfirmDelete(true)} className="mr-auto">
                Delete User
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={create.isPending || update.isPending}>
              {isNew ? 'Create User' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {error && <Alert>{error}</Alert>}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" hint={isNew ? 'Name is fetched from Google at first sign-in.' : undefined}>
              <TextInput disabled value={user?.name ?? ''} placeholder={isNew ? 'Auto-synced from Google' : ''} />
            </Field>
            <Field label="Email">
              <TextInput
                type="email"
                data-autofocus={isNew || undefined}
                disabled={!isNew}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. user@chula.ac.th"
              />
            </Field>
          </div>
          {!isNew && (
            <p className="text-xs text-gray-400 -mt-3">Both Name and Email are automatically synced with the Google account.</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Department" hint="The user's home department.">
              <NativeSelect value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                <option value="">Select Department...</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <Field
            label="Role"
            hint={
              !viewerIsSuper
                ? 'As an Admin, you can only set or edit roles below Admin (Instructor or Staff).'
                : isSelf
                  ? 'You cannot change your own role.'
                  : undefined
            }
          >
            <NativeSelect
              value={role}
              onChange={(e) => {
                const next = e.target.value as Role
                setRole(next)
                if (next !== 'staff') setCurriculumIds([])
                if (next !== 'admin') setScopeCurricula([])
              }}
              disabled={isSelf}
            >
              {roleOptions.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
          </Field>

          {role === 'staff' && (
            <div className="space-y-2">
              <SmallLabel>Curriculum access (download)</SmallLabel>
              <CurriculumTree
                label="Curriculum access"
                departments={departments}
                curricula={curricula}
                value={curriculumIds}
                onChange={setCurriculumIds}
              />
              <p className="text-xs text-gray-400">
                Tick a department to add all of its curricula, then untick any that don't apply. Staff can download every course
                portfolio in the ticked curricula, including courses added later.
              </p>
              {hiddenCurricula > 0 && (
                <p className="text-xs text-gray-500">
                  +{hiddenCurricula} {plural(hiddenCurricula, 'curriculum', 'curricula')} outside your scope (kept)
                </p>
              )}
            </div>
          )}

          {showScope && (
            <div className="space-y-2">
              <SmallLabel>Admin scope</SmallLabel>
              <CurriculumTree
                label="Admin scope"
                departments={departments}
                curricula={curricula}
                value={scopeCurricula}
                onChange={setScopeCurricula}
              />
              <p className="text-xs text-gray-400">
                Tick a department to add all of its curricula, then untick any that don't apply. Curricula added later are not
                included automatically.
              </p>
            </div>
          )}
        </div>
      </Modal>
      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete User"
        confirmLabel="Delete"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void doDelete()}
      >
        <p className="text-sm text-gray-600">
          Are you sure you want to delete <strong>{user ? displayName(user) : ''}</strong> ({user?.email})? This action cannot be
          undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
