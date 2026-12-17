'use client'

import { useQueryClient } from '@tanstack/react-query'

import { getDashboardControllerGetSummaryQueryKey } from '@/api/generated/dashboard/dashboard'
import { getFinanceLogsControllerListLogsQueryKey } from '@/api/generated/finance-logs/finance-logs'
import { getLessonsControllerListLessonsQueryKey } from '@/api/generated/lessons/lessons'
import type {
	TeacherRateListResponse,
	TeacherRatePreviewQuery
} from '@/api/generated/models'
import { getPayoutsControllerGetReportQueryKey } from '@/api/generated/payouts/payouts'
import {
	getTeacherRatesControllerListRatesQueryKey,
	getTeacherRatesControllerPreviewRateQueryKey,
	useTeacherRatesControllerDeleteRate,
	useTeacherRatesControllerListRates,
	useTeacherRatesControllerPreviewRate,
	useTeacherRatesControllerSetRate
} from '@/api/generated/teacher-rates/teacher-rates'
import {
	getTeachersControllerGetTeacherQueryKey,
	getTeachersControllerListTeachersQueryKey
} from '@/api/generated/teachers/teachers'

export function useTeacherRates(teacherId: string) {
	return useTeacherRatesControllerListRates(teacherId)
}

/**
 * Which held lessons a rate would affect. Never cached: lessons may be marked
 * or paid out between two openings of the dialog.
 */
export function useTeacherRatePreview(
	teacherId: string,
	params: TeacherRatePreviewQuery | null
) {
	return useTeacherRatesControllerPreviewRate(teacherId, {
		query: {
			queryKey: [
				...getTeacherRatesControllerPreviewRateQueryKey(teacherId),
				params
			],
			enabled: params !== null,
			gcTime: 0,
			staleTime: 0,
			retry: false
		},
		request: { params }
	})
}

// Ставка меняет начисления занятий, а с ними выплаты, прибыль и историю
function useRefreshAfterRateChange() {
	const queryClient = useQueryClient()

	return (rates: TeacherRateListResponse, teacherId: string) => {
		queryClient.setQueryData(
			getTeacherRatesControllerListRatesQueryKey(teacherId),
			rates
		)

		return Promise.all(
			[
				getTeachersControllerGetTeacherQueryKey(teacherId),
				getTeachersControllerListTeachersQueryKey(),
				getLessonsControllerListLessonsQueryKey(),
				getPayoutsControllerGetReportQueryKey(),
				getDashboardControllerGetSummaryQueryKey(),
				getFinanceLogsControllerListLogsQueryKey()
			].map(queryKey => queryClient.invalidateQueries({ queryKey }))
		)
	}
}

export function useSetTeacherRate() {
	const refresh = useRefreshAfterRateChange()

	return useTeacherRatesControllerSetRate({
		mutation: { onSuccess: (rates, { id }) => refresh(rates, id) }
	})
}

export function useDeleteTeacherRate() {
	const queryClient = useQueryClient()
	const refresh = useRefreshAfterRateChange()

	return useTeacherRatesControllerDeleteRate({
		mutation: {
			onSuccess: (rates, { id }) => refresh(rates, id),
			// Ставка уже удалена или начала действовать — список устарел
			onError: (_, { id }) =>
				void queryClient.invalidateQueries({
					queryKey: getTeacherRatesControllerListRatesQueryKey(id)
				})
		}
	})
}
