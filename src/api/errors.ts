import { isAxiosError } from 'axios'

import { formatMonth } from '@/features/period-locks/format'

type ApiErrorBody = {
	statusCode?: number
	message?: string | string[]
	archivedTeacherId?: string
}

export type ApiError = {
	status: number | undefined
	messages: string[]
	archivedTeacherId: string | undefined
}

/**
 * Backend messages are English and not meant for users: callers branch on the
 * status (and sometimes the raw message) and show their own texts.
 */
export function parseApiError(error: unknown): ApiError {
	if (!isAxiosError<ApiErrorBody>(error)) {
		return { status: undefined, messages: [], archivedTeacherId: undefined }
	}

	const body = error.response?.data
	const message = body?.message

	return {
		status: error.response?.status,
		messages: Array.isArray(message) ? message : message ? [message] : [],
		archivedTeacherId: body?.archivedTeacherId
	}
}

export function hasMessage(error: ApiError, text: string) {
	return error.messages.some(message => message.includes(text))
}

const SELECT_ORGANIZATION_PATH = '/select-organization'

/** The operation touches a month closed in «Настройки → Закрытие месяцев». */
export function isClosedPeriodError(error: ApiError) {
	return error.status === 409 && hasMessage(error, 'is closed')
}

/**
 * Names the closed month from «Period 2026-11 is closed»: it may differ from
 * the month on screen, e.g. a December payment covers a November lesson.
 */
export function getClosedPeriodMessage(error: ApiError) {
	const month = error.messages
		.map(message => /Period (\d{4}-\d{2}) is closed/.exec(message)?.[1])
		.find(Boolean)

	return `${month ? formatMonth(month) : 'Месяц'} закрыт: его суммы менять нельзя. Владелец может открыть месяц в «Настройки → Закрытие месяцев».`
}

/**
 * Errors shared by every organization endpoint. Returns the text to show, or null
 * when the caller should handle the error itself.
 */
export function getCommonErrorMessage(error: ApiError) {
	if (error.status === 403) {
		if (hasMessage(error, 'Active organization is required')) {
			// Full reload on purpose: it also drops the react-query cache.
			// eslint-disable-next-line @next/next/no-location-assign-relative-destination
			window.location.assign(SELECT_ORGANIZATION_PATH)
			return null
		}

		return 'Недостаточно прав'
	}

	if (isClosedPeriodError(error)) {
		return getClosedPeriodMessage(error)
	}

	if (error.status === undefined) {
		return 'Нет связи с сервером. Попробуйте ещё раз.'
	}

	return null
}

export const UNKNOWN_ERROR_MESSAGE = 'Что-то пошло не так. Попробуйте ещё раз.'
