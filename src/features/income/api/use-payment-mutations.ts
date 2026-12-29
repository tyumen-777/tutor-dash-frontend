'use client'

import { useQueryClient } from '@tanstack/react-query'

import { getDashboardControllerGetSummaryQueryKey } from '@/api/generated/dashboard/dashboard'
import { getFinanceLogsControllerListLogsQueryKey } from '@/api/generated/finance-logs/finance-logs'
import { getLessonsControllerListLessonsQueryKey } from '@/api/generated/lessons/lessons'
import {
	getPaymentsControllerListPaymentsQueryKey,
	usePaymentsControllerCancelPayment,
	usePaymentsControllerCancelRefund,
	usePaymentsControllerCreatePayment,
	usePaymentsControllerCreateRefund,
	usePaymentsControllerUpdatePayment
} from '@/api/generated/payments/payments'
import {
	getStudentsControllerGetStudentBalanceQueryKey,
	getStudentsControllerGetStudentQueryKey,
	getStudentsControllerListStudentsQueryKey
} from '@/api/generated/students/students'

/**
 * A payment changes the student's lesson balance, so the student card and the
 * student list (balance column) are refreshed together with the payments.
 */
function usePaymentCache() {
	const queryClient = useQueryClient()

	return (payment: { student: { id: string } }) =>
		Promise.all(
			[
				getPaymentsControllerListPaymentsQueryKey(),
				// Оплата может погасить долговые занятия
				getLessonsControllerListLessonsQueryKey(),
				getDashboardControllerGetSummaryQueryKey(),
				getFinanceLogsControllerListLogsQueryKey(),
				getStudentsControllerListStudentsQueryKey(),
				getStudentsControllerGetStudentQueryKey(payment.student.id),
				getStudentsControllerGetStudentBalanceQueryKey(
					payment.student.id
				)
			].map(queryKey => queryClient.invalidateQueries({ queryKey }))
		)
}

export function useCreatePayment() {
	const refresh = usePaymentCache()

	return usePaymentsControllerCreatePayment({
		mutation: {
			onSuccess: refresh,
			// Без ответа сервера оплата могла сохраниться: обновляем списки,
			// чтобы её было видно и после закрытия формы
			onError: (_error, { data }) => {
				void refresh({ student: { id: data.studentId } })
			}
		}
	})
}

export function useUpdatePayment() {
	const refresh = usePaymentCache()

	return usePaymentsControllerUpdatePayment({
		mutation: { onSuccess: refresh }
	})
}

export function useCancelPayment() {
	const refresh = usePaymentCache()

	return usePaymentsControllerCancelPayment({
		mutation: { onSuccess: refresh }
	})
}

export function useCreateRefund() {
	const refresh = usePaymentCache()

	return usePaymentsControllerCreateRefund({
		mutation: { onSuccess: refresh }
	})
}

export function useCancelRefund() {
	const refresh = usePaymentCache()

	return usePaymentsControllerCancelRefund({
		mutation: { onSuccess: refresh }
	})
}
