'use client'

import { useQueryClient } from '@tanstack/react-query'

import { getBackendAuthControllerMeQueryKey } from '@/api/generated/backend-auth/backend-auth'
import {
	getProfileControllerGetProfileQueryKey,
	getProfileControllerListSessionsQueryKey,
	useProfileControllerChangePassword,
	useProfileControllerGetProfile,
	useProfileControllerListSessions,
	useProfileControllerRevokeOtherSessions,
	useProfileControllerRevokeSession,
	useProfileControllerUpdateProfile
} from '@/api/generated/profile/profile'

export function useProfile() {
	return useProfileControllerGetProfile()
}

export function useUpdateProfile() {
	const queryClient = useQueryClient()

	return useProfileControllerUpdateProfile({
		mutation: {
			onSuccess: profile => {
				queryClient.setQueryData(
					getProfileControllerGetProfileQueryKey(),
					profile
				)
				// Имя в сайдбаре берётся из сессии
				return queryClient.invalidateQueries({
					queryKey: getBackendAuthControllerMeQueryKey()
				})
			}
		}
	})
}

function useInvalidateSessions() {
	const queryClient = useQueryClient()

	return () =>
		queryClient.invalidateQueries({
			queryKey: getProfileControllerListSessionsQueryKey()
		})
}

export function useChangePassword() {
	const invalidateSessions = useInvalidateSessions()

	return useProfileControllerChangePassword({
		mutation: { onSuccess: invalidateSessions }
	})
}

export function useProfileSessions() {
	return useProfileControllerListSessions()
}

export function useRevokeSession() {
	const invalidateSessions = useInvalidateSessions()

	return useProfileControllerRevokeSession({
		mutation: { onSettled: invalidateSessions }
	})
}

export function useRevokeOtherSessions() {
	const invalidateSessions = useInvalidateSessions()

	return useProfileControllerRevokeOtherSessions({
		mutation: { onSettled: invalidateSessions }
	})
}
