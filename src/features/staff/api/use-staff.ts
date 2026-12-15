'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
	getOrganizationInvitationsControllerListInvitationsQueryKey,
	useOrganizationInvitationsControllerCreateInvitation,
	useOrganizationInvitationsControllerListInvitations,
	useOrganizationInvitationsControllerResendInvitation,
	useOrganizationInvitationsControllerRevokeInvitation
} from '@/api/generated/organization-invitations/organization-invitations'
import {
	getOrganizationControllerListMembersQueryKey,
	useOrganizationControllerListMembers,
	useOrganizationControllerRemoveMember
} from '@/api/generated/organization/organization'
import { getTeacherAccessControllerGetAccessQueryKey } from '@/api/generated/teacher-access/teacher-access'
import {
	EMAIL_POLL_INTERVAL_MS,
	isEmailPending
} from '@/features/invite/email-delivery'

/** Members of the school. Only owners and admins may request it. */
export function useStaffMembers(enabled: boolean) {
	return useOrganizationControllerListMembers({ query: { enabled } })
}

/**
 * Closes the member's access to the school. `teacherId` is the linked teacher
 * card: it stays, but its cabinet access changes.
 */
export function useRemoveStaffMember(teacherId: string | undefined) {
	const queryClient = useQueryClient()
	const invalidateInvitations = useInvalidateInvitations()

	return useOrganizationControllerRemoveMember({
		mutation: {
			// И после ошибки: сотрудника могли удалить в другой вкладке
			onSettled: () => {
				if (teacherId) {
					void queryClient.invalidateQueries({
						queryKey:
							getTeacherAccessControllerGetAccessQueryKey(
								teacherId
							)
					})
				}
				void invalidateInvitations()
				void queryClient.invalidateQueries({
					queryKey: getOrganizationControllerListMembersQueryKey()
				})
			}
		}
	})
}

/** Pending staff invitations, expired ones included. */
export function useStaffInvitations(enabled: boolean) {
	return useOrganizationInvitationsControllerListInvitations({
		query: {
			enabled,
			// Пока письмо в очереди, обновляем его статус
			refetchInterval: query =>
				query.state.data?.some(invitation =>
					isEmailPending(invitation.delivery)
				)
					? EMAIL_POLL_INTERVAL_MS
					: false
		}
	})
}

function useInvalidateInvitations() {
	const queryClient = useQueryClient()

	return () =>
		queryClient.invalidateQueries({
			queryKey:
				getOrganizationInvitationsControllerListInvitationsQueryKey()
		})
}

export function useCreateStaffInvitation() {
	const invalidate = useInvalidateInvitations()

	return useOrganizationInvitationsControllerCreateInvitation({
		mutation: { onSuccess: invalidate }
	})
}

export function useRevokeStaffInvitation() {
	const invalidate = useInvalidateInvitations()

	return useOrganizationInvitationsControllerRevokeInvitation({
		mutation: { onSuccess: invalidate }
	})
}

export function useResendStaffInvitation() {
	const invalidate = useInvalidateInvitations()

	return useOrganizationInvitationsControllerResendInvitation({
		mutation: { onSuccess: invalidate }
	})
}
