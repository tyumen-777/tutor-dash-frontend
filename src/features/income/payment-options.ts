import type {
	PaymentResponseMethod,
	PaymentResponseStatus
} from '@/api/generated/models'

export const PAYMENT_METHOD_LABELS: Record<PaymentResponseMethod, string> = {
	CASH: 'Наличные',
	CARD: 'Карта',
	TRANSFER: 'Перевод',
	OTHER: 'Другое'
}

export const PAYMENT_STATUS_LABELS: Record<PaymentResponseStatus, string> = {
	COMPLETED: 'Проведена',
	CANCELED: 'Отменена'
}

export const PAYMENT_STATUS_BADGE_VARIANTS: Record<
	PaymentResponseStatus,
	'success' | 'outline'
> = {
	COMPLETED: 'success',
	CANCELED: 'outline'
}

export const paymentMethodOptions = (
	Object.keys(PAYMENT_METHOD_LABELS) as PaymentResponseMethod[]
).map(value => ({ value, label: PAYMENT_METHOD_LABELS[value] }))

// Возврат — не статус оплаты, но ищут его в том же фильтре
export type PaymentStatusFilter = PaymentResponseStatus | 'REFUNDED'

export const paymentStatusOptions: {
	value: PaymentStatusFilter
	label: string
}[] = [
	{ value: 'COMPLETED', label: PAYMENT_STATUS_LABELS.COMPLETED },
	{ value: 'REFUNDED', label: 'С возвратом' },
	{ value: 'CANCELED', label: PAYMENT_STATUS_LABELS.CANCELED }
]

export const PAYMENT_HAS_REFUNDS_MESSAGE =
	'По оплате оформлен возврат. Сначала отмените его.'

const pluralRules = new Intl.PluralRules('ru-RU')

export function formatLessons(count: number) {
	const forms: Partial<Record<Intl.LDMLPluralRule, string>> = {
		one: 'занятие',
		few: 'занятия'
	}

	return `${count} ${forms[pluralRules.select(count)] ?? 'занятий'}`
}

/**
 * Price of one lesson in the package, or null when it cannot be computed.
 */
export function getLessonPrice(
	amount: number | string | undefined,
	lessonsCount: number | null | undefined
) {
	if (amount === undefined || amount === '' || !lessonsCount) return null

	const value = Number(amount)

	return Number.isFinite(value) ? value / lessonsCount : null
}
