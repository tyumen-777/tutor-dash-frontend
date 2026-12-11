import type { MissedLessonPayShare } from '@/api/generated/models'

// Шаг округления оплаты вверх, как PAY_ROUNDING_STEP на бэкенде
export const PAY_ROUNDING_STEP = 5

// Пока настройки школы не загрузились — значение по умолчанию бэкенда
export const FALLBACK_MISSED_PAY_SHARE: MissedLessonPayShare = {
	numerator: 2,
	denominator: 3
}

export const MISSED_PAY_PRESETS = [
	{ value: '1/1', label: 'Полная ставка' },
	{ value: '2/3', label: '2/3 ставки' },
	{ value: '1/2', label: 'Половина ставки' },
	{ value: '1/3', label: '1/3 ставки' },
	{ value: '0/1', label: 'Не оплачивается' }
] as const

export function shareKey(share: MissedLessonPayShare) {
	return `${share.numerator}/${share.denominator}`
}

/** «2/3 ставки», «67% ставки», «полная ставка», «не оплачивается». */
export function formatPayShare(share: MissedLessonPayShare) {
	if (share.numerator === 0) return 'не оплачивается'
	if (share.numerator === share.denominator) return 'полная ставка'
	if (share.denominator === 100) return `${share.numerator}% ставки`

	return `${share.numerator}/${share.denominator} ставки`
}

/**
 * Same as the backend: rate × minutes × share, rounded up to PAY_ROUNDING_STEP.
 * Multiplies first and divides once so 2/3 of 1500 is exactly 1000.
 */
export function calculateMissedPay(
	hourlyRate: number,
	durationMin: number,
	share: MissedLessonPayShare
) {
	const units = Math.round(hourlyRate * 100) * durationMin * share.numerator
	const divisor = 60 * share.denominator * PAY_ROUNDING_STEP * 100

	return Math.ceil(units / divisor) * PAY_ROUNDING_STEP
}
