import dayjs from 'dayjs'
import 'dayjs/locale/ru'

import {
	type ApiError,
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage
} from '@/api/errors'
import type { VacationResponse } from '@/api/generated/models'

type Days = Pick<VacationResponse, 'dateFrom' | 'dateTo'>

export function addDays(date: string, days: number) {
	return dayjs(date).add(days, 'day').format('YYYY-MM-DD')
}

/** «11 января» */
export function formatDay(date: string) {
	return dayjs(date).locale('ru').format('D MMMM')
}

/** «31 декабря 2026 – 10 января 2027», «1 – 9 мая 2027» */
export function formatVacationDays({ dateFrom, dateTo }: Days) {
	const from = dayjs(dateFrom).locale('ru')
	const to = dayjs(dateTo).locale('ru')

	if (dateFrom === dateTo) return to.format('D MMMM YYYY')

	const start = !from.isSame(to, 'year')
		? 'D MMMM YYYY'
		: from.isSame(to, 'month')
			? 'D'
			: 'D MMMM'

	return `${from.format(start)} – ${to.format('D MMMM YYYY')}`
}

export function getVacationName(vacation: VacationResponse) {
	return vacation.name ?? 'Каникулы'
}

/** Vacation that covers the day (YYYY-MM-DD). */
export function findVacation(vacations: VacationResponse[], date: string) {
	return vacations.find(
		({ dateFrom, dateTo }) => dateFrom <= date && date <= dateTo
	)
}

/** First day after the vacation, skipping the ones that follow right away. */
export function getReturnDay(vacations: VacationResponse[], dateTo: string) {
	let day = addDays(dateTo, 1)

	for (
		let next = findVacation(vacations, day);
		next;
		next = findVacation(vacations, day)
	) {
		day = addDays(next.dateTo, 1)
	}

	return day
}

/** «1 ученику», «5 ученикам» */
export function formatStudentsDative(count: number) {
	const isOne = count % 10 === 1 && count % 100 !== 11

	return `${count} ${isOne ? 'ученику' : 'ученикам'}`
}

export function getVacationErrorMessage(error: ApiError) {
	if (hasMessage(error, 'overlaps')) {
		return 'На эти дни каникулы уже есть. Измените их или выберите другие даты.'
	}
	if (hasMessage(error, 'already ended') || error.status === 404) {
		return 'Эти каникулы уже закончились или их удалили. Обновите страницу.'
	}
	if (hasMessage(error, 'in the past')) {
		return 'Каникулы не могут начинаться в прошлом.'
	}
	if (hasMessage(error, 'more than a year')) {
		return 'Каникулы могут начинаться не позже чем через год.'
	}
	if (hasMessage(error, 'longer than')) {
		return 'Каникулы не могут длиться больше года.'
	}
	if (hasMessage(error, 'Student')) {
		return 'Ученик в архиве или больше недоступен.'
	}

	return getCommonErrorMessage(error) ?? UNKNOWN_ERROR_MESSAGE
}
