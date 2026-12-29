import dayjs from 'dayjs'
import { z } from 'zod'

import { schoolNow } from '@/lib/school-time'

import type {
	CreatePaymentRequest,
	PaymentResponse,
	PaymentResponseMethod,
	UpdatePaymentRequest
} from '@/api/generated/models'

const methods = [
	'CASH',
	'CARD',
	'TRANSFER',
	'OTHER'
] as const satisfies readonly PaymentResponseMethod[]

export const paymentFormSchema = z.object({
	studentId: z.string().min(1, 'Выберите ученика'),
	amount: z
		.number({ error: 'Введите сумму' })
		.positive('Сумма должна быть больше нуля')
		.max(10_000_000, 'Слишком большая сумма')
		.refine(
			value => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
			'Не более двух знаков после запятой'
		),
	lessonsCount: z
		.number({ error: 'Укажите количество занятий' })
		.int('Целое число')
		.min(1, 'Минимум 1 занятие')
		.max(1000, 'Не более 1000 занятий'),
	paidOn: z
		.string()
		.min(1, 'Укажите дату')
		.refine(value => dayjs(value).isValid(), 'Введите корректную дату'),
	// Справочно: длительность занятий, на которую продан пакет; null — не указана
	lessonDuration: z.number().int().positive().nullable(),
	method: z.enum(methods, { error: 'Выберите способ оплаты' }),
	comment: z.string().trim().max(2000, 'Не более 2000 символов')
})

/** Закрыт ли месяц даты YYYY-MM-DD; closedMonths — в виде YYYY-MM. */
export function isInClosedMonth(date: string, closedMonths: string[]) {
	return closedMonths.includes(date.slice(0, 7))
}

/**
 * Будущее отсчитывается от сегодняшнего дня школы, а не браузера.
 * При правке дату нельзя перенести в закрытый месяц, но прежняя дата
 * допустима: в закрытом месяце можно поправить комментарий.
 */
export function createPaymentFormSchema(
	timezone: string,
	edit?: { paidOn: string; closedMonths: string[] }
) {
	return paymentFormSchema.extend({
		paidOn: paymentFormSchema.shape.paidOn
			.refine(
				value => value <= schoolNow(timezone).format('YYYY-MM-DD'),
				'Дата не может быть в будущем'
			)
			.refine(
				value =>
					!edit ||
					value === edit.paidOn ||
					!isInClosedMonth(value, edit.closedMonths),
				'Этот месяц закрыт — выберите другую дату'
			)
	})
}

export type PaymentFormValues = z.infer<typeof paymentFormSchema>

export function getCreateDefaultValues(
	timezone: string,
	studentId = ''
): Partial<PaymentFormValues> {
	return {
		studentId,
		amount: undefined,
		lessonsCount: undefined,
		lessonDuration: null,
		paidOn: schoolNow(timezone).format('YYYY-MM-DD'),
		method: 'TRANSFER',
		comment: ''
	}
}

export function getEditDefaultValues(
	payment: PaymentResponse
): PaymentFormValues {
	return {
		studentId: payment.student.id,
		amount: Number(payment.amount),
		lessonsCount: payment.lessonsCount ?? 1,
		lessonDuration: payment.lessonDuration,
		paidOn: payment.paidOn,
		method: payment.method,
		comment: payment.comment ?? ''
	}
}

export function toCreatePaymentRequest(
	values: PaymentFormValues,
	idempotencyKey: string
): CreatePaymentRequest {
	return {
		studentId: values.studentId,
		amount: values.amount,
		lessonsCount: values.lessonsCount,
		lessonDuration: values.lessonDuration,
		paidOn: values.paidOn,
		method: values.method,
		comment: values.comment || undefined,
		idempotencyKey
	}
}

export function toUpdatePaymentRequest(
	values: PaymentFormValues
): UpdatePaymentRequest {
	return {
		amount: values.amount,
		lessonsCount: values.lessonsCount,
		lessonDuration: values.lessonDuration,
		paidOn: values.paidOn,
		method: values.method,
		comment: values.comment
	}
}
