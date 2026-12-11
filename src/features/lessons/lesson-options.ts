import { PAY_ROUNDING_STEP, formatPayShare } from './missed-pay'
import type {
	LessonResponse,
	LessonResponseStatus
} from '@/api/generated/models'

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

/**
 * Status badge of a lesson: a held lesson the student missed shows as
 * «Пропуск» — it is deducted and paid like a held one, at a share of the rate.
 */
export function getLessonStatusBadge(
	lesson: Pick<LessonResponse, 'status' | 'attendance' | 'missedPayShare'>
): {
	label: string
	variant: (typeof LESSON_STATUS_BADGE_VARIANTS)[LessonResponseStatus]
	title?: string
} {
	if (lesson.status === 'COMPLETED' && lesson.attendance === 'MISSED') {
		return {
			label: 'Пропуск',
			variant: 'warning',
			title: lesson.missedPayShare
				? `Ученик не пришёл: занятие списано, преподавателю — ${formatPayShare(lesson.missedPayShare)}`
				: 'Ученик не пришёл: занятие списано'
		}
	}

	return {
		label: LESSON_STATUS_LABELS[lesson.status],
		variant: LESSON_STATUS_BADGE_VARIANTS[lesson.status]
	}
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
 * paid pro rata from the hourly rate and rounded up to PAY_ROUNDING_STEP.
 */
export function calculateTeacherPay(hourlyRate: number, durationMin: number) {
	if (durationMin === 60) return hourlyRate

	return (
		Math.ceil((hourlyRate * durationMin) / 60 / PAY_ROUNDING_STEP) *
		PAY_ROUNDING_STEP
	)
}
