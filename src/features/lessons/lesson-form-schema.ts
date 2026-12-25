import dayjs from 'dayjs'
import { z } from 'zod'

import { fromSchoolTime, schoolNow, toSchoolTime } from '@/lib/school-time'

import type {
	CreateLessonRequest,
	LessonResponse,
	ScheduleLessonRequest,
	UpdateLessonRequest
} from '@/api/generated/models'

const lessonFieldsSchema = z.object({
	studentId: z.string().min(1, 'Выберите ученика'),
	teacherId: z.string().min(1, 'Выберите преподавателя'),
	date: z
		.string()
		.min(1, 'Укажите дату')
		.refine(value => dayjs(value).isValid(), 'Введите корректную дату'),
	time: z.string().regex(/^\d{2}:\d{2}$/, 'Укажите время'),
	// Список вариантов задаёт школа; бэкенд проверяет, что длительность включена
	durationMin: z.number({ error: 'Выберите длительность' }).int().positive(),
	topic: z.string().trim().max(500, 'Не более 500 символов'),
	homework: z.string().trim().max(2000, 'Не более 2000 символов'),
	// MISSED — пропуск без предупреждения: занятие списывается, преподавателю —
	// доля ставки. PLANNED — занятие ещё впереди, списания и начисления нет
	attendance: z.enum(['ATTENDED', 'MISSED', 'PLANNED'])
})

export type LessonFormValues = z.infer<typeof lessonFieldsSchema>

// Сколько дней назад преподаватель может сам внести занятие (как на бэкенде)
export const TEACHER_BACKDATE_DAYS = 7

export const TOO_OLD_LESSON_MESSAGE = `Можно внести занятие не старше ${TEACHER_BACKDATE_DAYS} дней — более раннее внесёт менеджер`

/** Самая ранняя дата (YYYY-MM-DD), за которую преподаватель вносит занятие. */
export function getTeacherMinLessonDate(timezone: string): string {
	return schoolNow(timezone)
		.subtract(TEACHER_BACKDATE_DAYS, 'day')
		.format('YYYY-MM-DD')
}

export const PAST_PLANNED_TIME_MESSAGE = 'Это время уже прошло'

// Дата и время вводятся по часам школы, а не браузера.
// minDate — ограничение для преподавателя, который вносит своё занятие;
// canPlan — в форме есть вариант «Запланировано»
export function createLessonFormSchema(
	timezone: string,
	{ minDate, canPlan = false }: { minDate?: string; canPlan?: boolean } = {}
) {
	const isFuture = (values: { date: string; time: string }) =>
		fromSchoolTime(values.date, values.time, timezone).isAfter(dayjs())

	return lessonFieldsSchema
		.refine(
			values => values.attendance === 'PLANNED' || !isFuture(values),
			{
				message: canPlan
					? 'Для будущего занятия выберите статус «Запланировано»'
					: 'Занятие не может быть в будущем',
				path: ['time']
			}
		)
		.refine(values => values.attendance !== 'PLANNED' || isFuture(values), {
			message: PAST_PLANNED_TIME_MESSAGE,
			path: ['time']
		})
		.refine(values => !minDate || values.date >= minDate, {
			message: TOO_OLD_LESSON_MESSAGE,
			path: ['date']
		})
}

/**
 * Date and time a new lesson starts with: the previous full hour for a held
 * lesson, the next one for a planned lesson.
 */
export function getDefaultStart(timezone: string, planned: boolean) {
	const start = schoolNow(timezone)
		.add(planned ? 1 : -1, 'hour')
		.startOf('hour')

	return { date: start.format('YYYY-MM-DD'), time: start.format('HH:mm') }
}

export function getCreateDefaultValues(
	timezone: string,
	durationMin: number
): Partial<LessonFormValues> {
	return {
		studentId: '',
		teacherId: '',
		...getDefaultStart(timezone, false),
		durationMin,
		topic: '',
		homework: '',
		attendance: 'ATTENDED'
	}
}

export function getEditDefaultValues(
	lesson: LessonResponse,
	timezone: string
): Partial<LessonFormValues> {
	const startsAt = toSchoolTime(lesson.startsAt, timezone)

	return {
		studentId: lesson.student?.id ?? '',
		teacherId: lesson.teacher.id,
		date: startsAt.format('YYYY-MM-DD'),
		time: startsAt.format('HH:mm'),
		durationMin: lesson.durationMin,
		topic: lesson.topic ?? '',
		homework: lesson.homework ?? '',
		attendance: lesson.attendance ?? 'ATTENDED'
	}
}

function toAttendance({ attendance }: LessonFormValues) {
	return attendance === 'MISSED' ? 'MISSED' : 'ATTENDED'
}

// Ученик не меняется; пустые тема и ДЗ очищают поля
export function toUpdateLessonRequest(
	values: LessonFormValues,
	timezone: string
): UpdateLessonRequest {
	return {
		teacherId: values.teacherId,
		startsAt: fromSchoolTime(
			values.date,
			values.time,
			timezone
		).toISOString(),
		durationMin: values.durationMin,
		attendance: toAttendance(values),
		topic: values.topic,
		homework: values.homework
	}
}

export function toCreateLessonRequest(
	values: LessonFormValues,
	timezone: string
): CreateLessonRequest {
	return {
		studentId: values.studentId,
		teacherId: values.teacherId,
		startsAt: fromSchoolTime(
			values.date,
			values.time,
			timezone
		).toISOString(),
		durationMin: values.durationMin,
		attendance: toAttendance(values),
		topic: values.topic || undefined,
		homework: values.homework || undefined
	}
}

export function toScheduleLessonRequest(
	values: LessonFormValues,
	timezone: string
): ScheduleLessonRequest {
	return {
		studentId: values.studentId,
		teacherId: values.teacherId,
		startsAt: fromSchoolTime(
			values.date,
			values.time,
			timezone
		).toISOString(),
		durationMin: values.durationMin,
		topic: values.topic || undefined
	}
}
