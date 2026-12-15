'use client'

import { useQueryClient } from '@tanstack/react-query'

import { getDashboardControllerGetSummaryQueryKey } from '@/api/generated/dashboard/dashboard'
import { getLessonsControllerListLessonsQueryKey } from '@/api/generated/lessons/lessons'
import {
	getScheduleRulesControllerListRulesQueryKey,
	useScheduleRulesControllerCreateRules,
	useScheduleRulesControllerEndRule,
	useScheduleRulesControllerListRules,
	useScheduleRulesControllerUpdateRule
} from '@/api/generated/schedule-rules/schedule-rules'

/** Weekly schedule of a student: current and future rules. */
export function useStudentSchedule(studentId: string) {
	const params = { studentId }

	return useScheduleRulesControllerListRules({
		query: {
			queryKey: [...getScheduleRulesControllerListRulesQueryKey(), params]
		},
		request: { params }
	})
}

/**
 * The schedule plans and removes lessons, so the calendar, lesson lists and
 * the dashboard are refreshed together with it.
 */
export function useScheduleCache() {
	const queryClient = useQueryClient()

	return () =>
		Promise.all(
			[
				getScheduleRulesControllerListRulesQueryKey(),
				getLessonsControllerListLessonsQueryKey(),
				getDashboardControllerGetSummaryQueryKey()
			].map(queryKey => queryClient.invalidateQueries({ queryKey }))
		)
}

export function useCreateScheduleRules() {
	const refresh = useScheduleCache()

	return useScheduleRulesControllerCreateRules({
		mutation: { onSuccess: () => refresh() }
	})
}

export function useUpdateScheduleRule() {
	const refresh = useScheduleCache()

	return useScheduleRulesControllerUpdateRule({
		mutation: { onSuccess: () => refresh() }
	})
}

export function useEndScheduleRule() {
	const refresh = useScheduleCache()

	return useScheduleRulesControllerEndRule({
		mutation: { onSuccess: () => refresh() }
	})
}
