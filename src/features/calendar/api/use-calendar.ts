'use client'

import { keepPreviousData } from '@tanstack/react-query'

import { useLessonsControllerGetCalendar } from '@/api/generated/lessons/lessons'
import type { LessonCalendarQuery } from '@/api/generated/models'

// Ключ начинается с /lessons: любое изменение занятия обновляет и календарь
export function useCalendar(params: LessonCalendarQuery) {
	return useLessonsControllerGetCalendar({
		query: {
			queryKey: ['/lessons', 'calendar', params],
			placeholderData: keepPreviousData
		},
		request: { params }
	})
}
