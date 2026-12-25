import { PAY_ROUNDING_STEP, formatPayShare } from './missed-pay'
import type {
	LessonResponse,
	LessonResponseStatus,
	StudentResponse,
	TeacherResponseRateHistoryItem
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
	lesson: Pick<LessonResponse, 'status' | 'attendance'> &
		Partial<Pick<LessonResponse, 'missedPayShare'>>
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

export const lessonStatusOptions = (
	[
		'SCHEDULED',
		'COMPLETED',
		'RESCHEDULED',
		'CANCELED'
	] as const satisfies LessonResponseStatus[]
).map(value => ({ value, label: LESSON_STATUS_LABELS[value] }))

// Пока настройки школы не загрузились — значения по умолчанию бэкенда
export const FALLBACK_LESSON_DURATIONS = [45, 60]
export const FALLBACK_DEFAULT_LESSON_DURATION = 60

export function formatDuration(minutes: number) {
	return `${minutes} минут`
}

/** Lesson duration of a student: their own or the school default. */
export function getStudentLessonDuration(
	student: Pick<StudentResponse, 'lessonDuration'> | null | undefined,
	schoolDefault: number
) {
	return student?.lessonDuration ?? schoolDefault
}

/**
 * Durations offered in a form: those enabled in the school, plus the current
 * one (of an edited lesson or of the student) even if the school has disabled it.
 */
export function getLessonDurationOptions(
	enabled: readonly number[],
	current?: number | null
) {
	const values =
		current != null && !enabled.includes(current)
			? [...enabled, current].sort((a, b) => a - b)
			: enabled

	return values.map(value => ({
		value: String(value),
		label: formatDuration(value)
	}))
}

/**
 * The rate that applies on a date (YYYY-MM-DD), mirroring the backend: the
 * latest started one, or the very first for earlier dates.
 */
export function rateOn(
	history: readonly TeacherResponseRateHistoryItem[],
	date: string
) {
	const sorted = [...history].sort((a, b) =>
		a.effectiveFrom.localeCompare(b.effectiveFrom)
	)

	return (
		sorted.findLast(rate => rate.effectiveFrom <= date) ?? sorted[0] ?? null
	)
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
