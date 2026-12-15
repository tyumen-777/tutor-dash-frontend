'use client'

import { useQueryClient } from '@tanstack/react-query'

import { getDashboardControllerGetSummaryQueryKey } from '@/api/generated/dashboard/dashboard'
import {
	getStudentsControllerGetStudentQueryKey,
	getStudentsControllerListStudentsQueryKey,
	useStudentsControllerArchiveStudent,
	useStudentsControllerDeleteStudent,
	useStudentsControllerRestoreStudent
} from '@/api/generated/students/students'
import { useScheduleCache } from '@/features/schedule/api/use-schedule'

/**
 * Archiving changes the student lists (active / archive tabs), the card and
 * the dashboard counters, so all of them are refreshed.
 */
function useStudentStatusCache() {
	const queryClient = useQueryClient()
	const refreshSchedule = useScheduleCache()

	return (id: string) =>
		Promise.all([
			// Архив отменяет будущие занятия; обзор обновится здесь же
			refreshSchedule(),
			...[
				getStudentsControllerListStudentsQueryKey(),
				getStudentsControllerGetStudentQueryKey(id)
			].map(queryKey => queryClient.invalidateQueries({ queryKey }))
		])
}

export function useArchiveStudent() {
	const refresh = useStudentStatusCache()

	return useStudentsControllerArchiveStudent({
		mutation: { onSettled: (_, __, { id }) => refresh(id) }
	})
}

export function useRestoreStudent() {
	const refresh = useStudentStatusCache()

	return useStudentsControllerRestoreStudent({
		mutation: { onSettled: (_, __, { id }) => refresh(id) }
	})
}

/**
 * Deleting is only for students created by mistake: the server refuses (409)
 * when the student already has lessons, packages or payments.
 */
export function useDeleteStudent() {
	const queryClient = useQueryClient()
	const refresh = useStudentStatusCache()

	return useStudentsControllerDeleteStudent({
		mutation: {
			onSuccess: (_, { id }) => {
				queryClient.removeQueries({
					queryKey: getStudentsControllerGetStudentQueryKey(id)
				})
				return Promise.all(
					[
						getStudentsControllerListStudentsQueryKey(),
						getDashboardControllerGetSummaryQueryKey()
					].map(queryKey =>
						queryClient.invalidateQueries({ queryKey })
					)
				)
			},
			onError: (_, { id }) => refresh(id)
		}
	})
}
