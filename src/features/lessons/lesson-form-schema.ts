import dayjs from 'dayjs'
import { z } from 'zod'

import { fromSchoolTime, schoolNow, toSchoolTime } from '@/lib/school-time'

import type {
	CreateLessonRequest,
	LessonResponse,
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
	// Пропуск без предупреждения: занятие списывается, преподавателю — доля ставки
	attendance: z.enum(['ATTENDED', 'MISSED'])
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

// Дата и время вводятся по часам школы, а не браузера.
// minDate — ограничение для преподавателя, который вносит своё занятие
export function createLessonFormSchema(timezone: string, minDate?: string) {
	return lessonFieldsSchema
		.refine(
			values =>
				!fromSchoolTime(values.date, values.time, timezone).isAfter(
					dayjs()
				),
			{ message: 'Занятие не может быть в будущем', path: ['time'] }
		)
		.refine(values => !minDate || values.date >= minDate, {
			message: TOO_OLD_LESSON_MESSAGE,
			path: ['date']
		})
}

export function getCreateDefaultValues(
	timezone: string,
	durationMin: number
): Partial<LessonFormValues> {
	const now = schoolNow(timezone)

	return {
		studentId: '',
		teacherId: '',
		date: now.format('YYYY-MM-DD'),
		time: now.subtract(1, 'hour').startOf('hour').format('HH:mm'),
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
		attendance: values.attendance,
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
		attendance: values.attendance,
		topic: values.topic || undefined,
		homework: values.homework || undefined
	}
}
