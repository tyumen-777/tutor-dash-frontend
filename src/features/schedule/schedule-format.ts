import dayjs from 'dayjs'

import {
	type ApiError,
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage
} from '@/api/errors'

/** ISO days: 1 is Monday. */
export const WEEKDAYS = [
	{ value: 1, short: 'Пн', label: 'Понедельник' },
	{ value: 2, short: 'Вт', label: 'Вторник' },
	{ value: 3, short: 'Ср', label: 'Среда' },
	{ value: 4, short: 'Чт', label: 'Четверг' },
	{ value: 5, short: 'Пт', label: 'Пятница' },
	{ value: 6, short: 'Сб', label: 'Суббота' },
	{ value: 7, short: 'Вс', label: 'Воскресенье' }
]

export function getWeekdayLabel(weekday: number) {
	return WEEKDAYS.find(day => day.value === weekday)?.label ?? ''
}

export function formatDayMonth(date: string) {
	return dayjs(date).format('DD.MM')
}

export function getScheduleErrorMessage(error: ApiError) {
	if (hasMessage(error, 'already has a regular lesson')) {
		return 'У преподавателя уже есть постоянное занятие в это время.'
	}
	if (hasMessage(error, 'on all upcoming dates')) {
		return 'Преподаватель занят в это время во все ближайшие недели.'
	}
	if (hasMessage(error, 'already ended') || error.status === 404) {
		return 'Это расписание уже закончилось или его изменили. Обновите страницу.'
	}
	if (hasMessage(error, 'in the past')) {
		return 'Дата не может быть в прошлом.'
	}
	if (hasMessage(error, 'more than a year')) {
		return 'Дата может быть не дальше чем через год.'
	}
	if (hasMessage(error, 'not enabled')) {
		return 'Эта длительность отключена в настройках школы.'
	}
	if (hasMessage(error, 'Student is archived')) {
		return 'Ученик в архиве.'
	}
	if (hasMessage(error, 'Teacher is archived')) {
		return 'Преподаватель в архиве. Выберите другого.'
	}

	return getCommonErrorMessage(error) ?? UNKNOWN_ERROR_MESSAGE
}
