'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
	getStudentsControllerGetStudentQueryKey,
	getStudentsControllerListStudentsQueryKey,
	useStudentsControllerUpdateStudent
} from '@/api/generated/students/students'
import { useScheduleCache } from '@/features/schedule/api/use-schedule'

export function useUpdateStudent() {
	const queryClient = useQueryClient()
	const refreshSchedule = useScheduleCache()

	return useStudentsControllerUpdateStudent({
		mutation: {
			onSuccess: (_, { id }) =>
				Promise.all([
					// Пауза убирает занятия из календаря, возвращение — ставит
					refreshSchedule(),
					queryClient.invalidateQueries({
						queryKey: getStudentsControllerListStudentsQueryKey()
					}),
					queryClient.invalidateQueries({
						queryKey: getStudentsControllerGetStudentQueryKey(id)
					})
				])
		}
	})
}
