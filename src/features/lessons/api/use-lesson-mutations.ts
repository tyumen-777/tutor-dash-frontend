'use client'

import { useQueryClient } from '@tanstack/react-query'

import {
	getLessonsControllerListLessonsQueryKey,
	useLessonsControllerCancelLesson,
	useLessonsControllerCompleteLesson,
	useLessonsControllerCreateLesson,
	useLessonsControllerDeleteLesson,
	useLessonsControllerRescheduleLesson,
	useLessonsControllerScheduleLesson,
	useLessonsControllerUpdateLesson
} from '@/api/generated/lessons/lessons'
import { getMeControllerGetEarningsQueryKey } from '@/api/generated/me/me'
import type { LessonResponse } from '@/api/generated/models'
import { getPayoutsControllerGetReportQueryKey } from '@/api/generated/payouts/payouts'
import { getScheduleRulesControllerListRulesQueryKey } from '@/api/generated/schedule-rules/schedule-rules'
import {
	getStudentsControllerGetStudentBalanceQueryKey,
	getStudentsControllerGetStudentQueryKey,
	getStudentsControllerListStudentsQueryKey
} from '@/api/generated/students/students'
import { getTeachersControllerGetTeacherQueryKey } from '@/api/generated/teachers/teachers'

/**
 * A lesson changes the student's lesson balance and the teacher's earnings,
 * so both profiles, the student list and the payout report are refreshed
 * together with lessons.
 */
function useLessonCache() {
	const queryClient = useQueryClient()

	return (lesson: LessonResponse, previousTeacherId?: string) =>
		Promise.all(
			[
				getLessonsControllerListLessonsQueryKey(),
				// Отменённое занятие могло освободить дату в расписании
				getScheduleRulesControllerListRulesQueryKey(),
				getPayoutsControllerGetReportQueryKey(),
				getMeControllerGetEarningsQueryKey(),
				getStudentsControllerListStudentsQueryKey(),
				getTeachersControllerGetTeacherQueryKey(lesson.teacher.id),
				...(previousTeacherId && previousTeacherId !== lesson.teacher.id
					? [
							getTeachersControllerGetTeacherQueryKey(
								previousTeacherId
							)
						]
					: []),
				...(lesson.student
					? [
							getStudentsControllerGetStudentQueryKey(
								lesson.student.id
							),
							getStudentsControllerGetStudentBalanceQueryKey(
								lesson.student.id
							)
						]
					: [])
			].map(queryKey => queryClient.invalidateQueries({ queryKey }))
		)
}

export function useCreateLesson() {
	const refresh = useLessonCache()

	return useLessonsControllerCreateLesson({
		mutation: { onSuccess: lesson => refresh(lesson) }
	})
}

/**
 * When the teacher changes, the earnings move from the previous teacher's
 * profile to the new one, so both are refreshed.
 */
export function useUpdateLesson(previousTeacherId?: string) {
	const refresh = useLessonCache()

	return useLessonsControllerUpdateLesson({
		mutation: { onSuccess: lesson => refresh(lesson, previousTeacherId) }
	})
}

export function useCancelLesson() {
	const refresh = useLessonCache()

	return useLessonsControllerCancelLesson({
		mutation: { onSuccess: lesson => refresh(lesson) }
	})
}

export function useDeleteLesson() {
	const refresh = useLessonCache()

	return useLessonsControllerDeleteLesson({
		mutation: { onSuccess: lesson => refresh(lesson) }
	})
}

export function useScheduleLesson() {
	const refresh = useLessonCache()

	return useLessonsControllerScheduleLesson({
		mutation: { onSuccess: lesson => refresh(lesson) }
	})
}

export function useCompleteLesson() {
	const refresh = useLessonCache()

	return useLessonsControllerCompleteLesson({
		mutation: { onSuccess: lesson => refresh(lesson) }
	})
}

export function useRescheduleLesson(previousTeacherId: string) {
	const refresh = useLessonCache()

	return useLessonsControllerRescheduleLesson({
		mutation: { onSuccess: lesson => refresh(lesson, previousTeacherId) }
	})
}
