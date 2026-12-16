'use client'

import { keepPreviousData } from '@tanstack/react-query'

import type { ListStudentsQuery } from '@/api/generated/models'
import {
	getStudentsControllerListStudentsQueryKey,
	studentsControllerListStudents,
	useStudentsControllerListStudents
} from '@/api/generated/students/students'

export type StudentsTab = 'current' | 'archived'

// orval не генерирует query-параметры для этого эндпоинта, поэтому они
// передаются через axios.

const SEARCH_LIMIT = 20

/**
 * Поиск ученика для выпадающих списков (оплата, занятие): ищет на сервере
 * по ФИО, телефону, email и Telegram среди всех, кроме архивных.
 * С `includeArchived` — и среди архивных (например, чтобы вернуть деньги).
 */
export function useStudentSearch(search: string, includeArchived = false) {
	const params: ListStudentsQuery = {
		status: includeArchived ? 'ALL' : undefined,
		search: search || undefined,
		limit: SEARCH_LIMIT
	}

	return useStudentsControllerListStudents({
		query: {
			// Префикс общий: инвалидация списка обновляет все списки учеников
			queryKey: [
				...getStudentsControllerListStudentsQueryKey(),
				'search',
				params
			],
			// Пока ищем, показываем предыдущие результаты
			placeholderData: keepPreviousData
		},
		request: { params }
	})
}

export type StudentsPageParams = Omit<ListStudentsQuery, 'status'> & {
	tab: StudentsTab
}

function toQuery({ tab, ...params }: StudentsPageParams): ListStudentsQuery {
	return {
		...params,
		search: params.search || undefined,
		status: tab === 'archived' ? 'ARCHIVED' : undefined
	}
}

export function getStudentsPageQueryKey(params: StudentsPageParams) {
	return [
		...getStudentsControllerListStudentsQueryKey(),
		'page',
		toQuery(params)
	] as const
}

/** Одна страница таблицы учеников: листание, сортировка и поиск на сервере. */
export function useStudentsPage(params: StudentsPageParams) {
	return useStudentsControllerListStudents({
		query: {
			queryKey: getStudentsPageQueryKey(params),
			// Пока грузится следующая страница, показываем текущую
			placeholderData: keepPreviousData
		},
		request: { params: toQuery(params) }
	})
}

export function fetchStudentsPage(params: StudentsPageParams) {
	return studentsControllerListStudents({ params: toQuery(params) })
}
