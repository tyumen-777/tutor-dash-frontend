'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import type { PreviewVacationRequest } from '@/api/generated/models'
import {
	getVacationsControllerListVacationsQueryKey,
	useVacationsControllerCreateVacation,
	useVacationsControllerDeleteVacation,
	useVacationsControllerListVacations,
	useVacationsControllerPreviewNotice,
	useVacationsControllerSendNotice,
	useVacationsControllerUpdateVacation,
	vacationsControllerPreviewVacation
} from '@/api/generated/vacations/vacations'
import { useScheduleCache } from '@/features/schedule/api/use-schedule'

/** School vacations; with `studentId` also the ones of this student. */
export function useVacations(studentId?: string) {
	const params = studentId ? { studentId } : {}

	return useVacationsControllerListVacations({
		query: {
			queryKey: [...getVacationsControllerListVacationsQueryKey(), params]
		},
		request: { params }
	})
}

/** What leaves the calendar on these days; null while they are invalid. */
export function useVacationPreview(request: PreviewVacationRequest | null) {
	return useQuery({
		queryKey: ['/vacations', 'preview', request],
		queryFn: () =>
			vacationsControllerPreviewVacation(
				request as PreviewVacationRequest
			),
		enabled: request !== null,
		// Календарь могли изменить: перед сохранением нужны свежие цифры
		staleTime: 0
	})
}

/** Who will be told about the vacation and what they will read. */
export function useVacationNoticePreview(id: string) {
	return useVacationsControllerPreviewNotice(id, {
		// Занятия и чаты меняются в других разделах
		query: { staleTime: 0, gcTime: 0 }
	})
}

export function useSendVacationNotice() {
	return useVacationsControllerSendNotice()
}

/** A vacation removes or returns lessons, so the calendar is refreshed too. */
function useVacationCache() {
	const queryClient = useQueryClient()
	const refreshSchedule = useScheduleCache()

	return () =>
		Promise.all([
			queryClient.invalidateQueries({
				queryKey: getVacationsControllerListVacationsQueryKey()
			}),
			refreshSchedule()
		])
}

export function useCreateVacation() {
	const refresh = useVacationCache()

	return useVacationsControllerCreateVacation({
		mutation: { onSuccess: () => refresh() }
	})
}

export function useUpdateVacation() {
	const refresh = useVacationCache()

	return useVacationsControllerUpdateVacation({
		mutation: { onSuccess: () => refresh() }
	})
}

export function useDeleteVacation() {
	const refresh = useVacationCache()

	return useVacationsControllerDeleteVacation({
		mutation: { onSuccess: () => refresh() }
	})
}
