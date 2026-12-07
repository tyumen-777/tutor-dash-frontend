'use client'

import { getBrowserTimezone } from '@/lib/school-time'

import { isTeacherOnly, parseOrganizationRoles } from '../organization-role'

import { useBackendAuthControllerMe } from '@/api/generated/backend-auth/backend-auth'

/**
 * Roles of the current user in the session's active organization.
 */
export function useOrganizationRoles() {
	const organization = useActiveOrganization()

	return organization ? parseOrganizationRoles(organization.role) : []
}

/**
 * True for a member who is only a teacher: they work with their own lessons
 * and students and never see school finances.
 */
export function useIsTeacherOnly() {
	return isTeacherOnly(useOrganizationRoles())
}

const TEACHER_MANAGER_ROLES = ['owner', 'admin']

/**
 * Creating, archiving, restoring and deleting teachers is limited to owners
 * and admins.
 */
export function useCanManageTeachers() {
	return useOrganizationRoles().some(role =>
		TEACHER_MANAGER_ROLES.includes(role)
	)
}

const SETTINGS_MANAGER_ROLES = ['owner', 'admin']

/**
 * School details can be changed by owners and admins; other roles only see
 * them.
 */
export function useCanManageSettings() {
	return useOrganizationRoles().some(role =>
		SETTINGS_MANAGER_ROLES.includes(role)
	)
}

const STUDENT_MANAGER_ROLES = ['owner', 'admin', 'manager']

/**
 * Adding students is available to owners, admins and managers.
 */
export function useCanManageStudents() {
	return useOrganizationRoles().some(role =>
		STUDENT_MANAGER_ROLES.includes(role)
	)
}

const STUDENT_DELETE_ROLES = ['owner', 'admin']

/**
 * Deleting a student created by mistake is limited to owners and admins;
 * managers archive instead.
 */
export function useCanDeleteStudents() {
	return useOrganizationRoles().some(role =>
		STUDENT_DELETE_ROLES.includes(role)
	)
}

const FINANCE_MANAGER_ROLES = ['owner', 'admin']

/**
 * Registering, editing and canceling student payments is limited to owners
 * and admins.
 */
export function useCanManageFinance() {
	return useOrganizationRoles().some(role =>
		FINANCE_MANAGER_ROLES.includes(role)
	)
}

const EXPENSE_MANAGER_ROLES = ['owner', 'admin', 'accountant']

/**
 * Registering, editing and canceling school expenses is available to owners,
 * admins and accountants.
 */
export function useCanManageExpenses() {
	return useOrganizationRoles().some(role =>
		EXPENSE_MANAGER_ROLES.includes(role)
	)
}

const LESSON_MANAGER_ROLES = ['owner', 'admin', 'manager']

/**
 * Registering and canceling held lessons is available to owners, admins and
 * managers.
 */
export function useCanManageLessons() {
	return useOrganizationRoles().some(role =>
		LESSON_MANAGER_ROLES.includes(role)
	)
}

const LESSON_DELETER_ROLES = ['owner', 'admin']

/**
 * Deleting lessons registered by mistake is limited to owners and admins.
 */
export function useCanDeleteLessons() {
	return useOrganizationRoles().some(role =>
		LESSON_DELETER_ROLES.includes(role)
	)
}

const PERIOD_CLOSER_ROLES = ['owner', 'admin']

/**
 * Closing an ended month is available to owners and admins.
 */
export function useCanClosePeriods() {
	return useOrganizationRoles().some(role =>
		PERIOD_CLOSER_ROLES.includes(role)
	)
}

/**
 * Reopening a closed month is limited to the owner.
 */
export function useIsOwner() {
	return useOrganizationRoles().includes('owner')
}

/**
 * The active organization of the session (school), if one is selected.
 */
export function useActiveOrganization() {
	const { data: session } = useBackendAuthControllerMe()
	const activeOrganizationId = session?.session.activeOrganizationId

	return session?.organizations.find(item => item.id === activeOrganizationId)
}

/**
 * Timezone of the school; until the session is loaded the browser one is
 * used.
 */
export function useSchoolTimezone() {
	return useActiveOrganization()?.timezone ?? getBrowserTimezone()
}
