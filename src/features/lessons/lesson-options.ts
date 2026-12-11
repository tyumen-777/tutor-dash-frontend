import type { LessonResponseStatus } from '@/api/generated/models'

export const LESSON_STATUS_LABELS: Record<LessonResponseStatus, string> = {
	SCHEDULED: 'Запланировано',
	COMPLETED: 'Проведено',
	CANCELED: 'Отменено',
	RESCHEDULED: 'Перенесено',
	DELETED: 'Удалено'
}

export const LESSON_STATUS_BADGE_VARIANTS: Record<
	LessonResponseStatus,
	'success' | 'outline' | 'warning' | 'secondary' | 'destructive'
> = {
	SCHEDULED: 'secondary',
	COMPLETED: 'success',
	CANCELED: 'outline',
	RESCHEDULED: 'warning',
	DELETED: 'destructive'
}

// Пока занятия только вносятся по факту — фильтруем по этим двум статусам
export const lessonStatusOptions = (
	['COMPLETED', 'CANCELED'] as const satisfies LessonResponseStatus[]
).map(value => ({ value, label: LESSON_STATUS_LABELS[value] }))

// Пока настройки школы не загрузились — значения по умолчанию бэкенда
export const FALLBACK_LESSON_DURATIONS = [45, 60]
export const FALLBACK_DEFAULT_LESSON_DURATION = 60

export function formatDuration(minutes: number) {
	return `${minutes} минут`
}

/**
 * Durations offered in the lesson form: those enabled in the school, plus the
 * current duration of an edited lesson even if the school has disabled it.
 */
export function getLessonDurationOptions(
	enabled: readonly number[],
	current?: number
) {
	const values =
		current !== undefined && !enabled.includes(current)
			? [...enabled, current].sort((a, b) => a - b)
			: enabled

	return values.map(value => ({
		value: String(value),
		label: formatDuration(value)
	}))
}

/**
 * Teacher pay for a lesson, mirroring the backend: anything but 60 minutes is
 * paid pro rata from the hourly rate and rounded up to 10.
 */
export function calculateTeacherPay(hourlyRate: number, durationMin: number) {
	if (durationMin === 60) return hourlyRate

	return Math.ceil((hourlyRate * durationMin) / 60 / 10) * 10
}
