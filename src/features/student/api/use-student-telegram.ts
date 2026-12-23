'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
	getStudentTelegramControllerGetLinksQueryKey,
	useStudentTelegramControllerCreateInvite,
	useStudentTelegramControllerDeleteLink,
	useStudentTelegramControllerGetLinks,
	useStudentTelegramControllerUpdateLink
} from '@/api/generated/student-telegram/student-telegram'

export function useStudentTelegram(studentId: string) {
	return useStudentTelegramControllerGetLinks(studentId)
}

export function useCreateTelegramInvite() {
	return useStudentTelegramControllerCreateInvite()
}

export function useUpdateTelegramLink(studentId: string) {
	const queryClient = useQueryClient()

	return useStudentTelegramControllerUpdateLink({
		mutation: {
			onSuccess: () =>
				queryClient.invalidateQueries({
					queryKey:
						getStudentTelegramControllerGetLinksQueryKey(studentId)
				})
		}
	})
}

export function useDeleteTelegramLink(studentId: string) {
	const queryClient = useQueryClient()

	return useStudentTelegramControllerDeleteLink({
		mutation: {
			onSuccess: () =>
				queryClient.invalidateQueries({
					queryKey:
						getStudentTelegramControllerGetLinksQueryKey(studentId)
				})
		}
	})
}
