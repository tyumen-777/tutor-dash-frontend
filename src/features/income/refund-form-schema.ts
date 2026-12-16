import { z } from 'zod'

import { paymentFormSchema } from './payment-form-schema'
import { formatLessons } from './payment-options'
import type {
	CreateRefundRequest,
	PaymentResponse
} from '@/api/generated/models'

/** Осталось ли по оплате что возвращать: и занятия, и деньги. */
export function canRefund(payment: PaymentResponse) {
	return (
		payment.status === 'COMPLETED' &&
		(payment.lessonsLeft ?? 0) > 0 &&
		getRefundableAmount(payment) > 0
	)
}

/** Сколько денег по оплате ещё не вернули. */
export function getRefundableAmount(payment: PaymentResponse) {
	return roundMoney(Number(payment.amount) - Number(payment.refundedAmount))
}

/** Стоимость занятий по цене пакета. */
export function getLessonsValue(payment: PaymentResponse, lessons: number) {
	return payment.lessonsCount
		? roundMoney((Number(payment.amount) * lessons) / payment.lessonsCount)
		: 0
}

/** Сумма, которую форма предлагает вернуть за занятия. */
export function getSuggestedAmount(payment: PaymentResponse, lessons: number) {
	return Math.min(
		getLessonsValue(payment, lessons),
		getRefundableAmount(payment)
	)
}

export function createRefundFormSchema(
	payment: PaymentResponse,
	today: string
) {
	const lessonsLeft = payment.lessonsLeft ?? 0
	const { amount, lessonsCount, method, comment } = paymentFormSchema.shape

	return z.object({
		lessonsCount: lessonsCount.max(
			lessonsLeft,
			`В пакете осталось ${formatLessons(lessonsLeft)}`
		),
		amount: amount.max(
			getRefundableAmount(payment),
			'Больше, чем осталось по этой оплате'
		),
		refundedOn: z
			.string()
			.min(1, 'Укажите дату')
			.refine(value => value <= today, 'Дата не может быть в будущем')
			.refine(
				value => value >= payment.paidOn,
				'Возврат не может быть раньше оплаты'
			),
		method,
		comment
	})
}

export type RefundFormValues = z.infer<
	ReturnType<typeof createRefundFormSchema>
>

export function getRefundDefaultValues(
	payment: PaymentResponse,
	today: string
): RefundFormValues {
	const lessonsCount = payment.lessonsLeft ?? 0

	return {
		lessonsCount,
		amount: getSuggestedAmount(payment, lessonsCount),
		refundedOn: today,
		method: payment.method,
		comment: ''
	}
}

export function toCreateRefundRequest(
	values: RefundFormValues
): CreateRefundRequest {
	return { ...values, comment: values.comment || undefined }
}

export function roundMoney(value: number) {
	return Math.round(value * 100) / 100
}
