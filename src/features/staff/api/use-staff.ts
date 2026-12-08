'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
	getOrganizationInvitationsControllerListInvitationsQueryKey,
	useOrganizationInvitationsControllerCreateInvitation,
	useOrganizationInvitationsControllerListInvitations,
	useOrganizationInvitationsControllerRevokeInvitation
} from '@/api/generated/organization-invitations/organization-invitations'
import { useOrganizationControllerListMembers } from '@/api/generated/organization/organization'

/** Members of the school. Only owners and admins may request it. */
export function useStaffMembers(enabled: boolean) {
	return useOrganizationControllerListMembers({ query: { enabled } })
}

/** Pending staff invitations, expired ones included. */
export function useStaffInvitations(enabled: boolean) {
	return useOrganizationInvitationsControllerListInvitations({
		query: { enabled }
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
