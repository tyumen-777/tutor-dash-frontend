'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { PaginationState, SortingState } from '@tanstack/react-table'
import { useState } from 'react'

import { DataTable } from '@/components/data-table'
import { Button } from '@/components/ui/button'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import {
	type StudentsPageParams,
	type StudentsTab,
	fetchStudentsPage,
	getStudentsPageQueryKey,
	useStudentsPage
} from './api/use-students'
import { columns } from './columns'
import { StudentFormDialog } from './student-form-dialog'
import type { StudentResponse } from '@/api/generated/models'
import {
	useCanManageStudents,
	useIsTeacherOnly
} from '@/features/auth/api/use-organization-role'

// В кабинете преподавателя колонка «Преподаватель» не нужна: там только он сам
const teacherColumns = columns.filter(column => column.id !== 'teacher')

const tabs: { value: StudentsTab; label: string }[] = [
	{ value: 'current', label: 'Ученики' },
	{ value: 'archived', label: 'Архив' }
]

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]
const SEARCH_DELAY_MS = 300

function toSortParams(sorting: SortingState) {
	const [sort] = sorting
	if (!sort) return {}

	return {
		sort:
			sort.id === 'lessonsLeft'
				? ('lessonsLeft' as const)
				: ('name' as const),
		order: sort.desc ? ('desc' as const) : ('asc' as const)
	}
}

export default function StudentPage() {
	const queryClient = useQueryClient()
	const canManage = useCanManageStudents()
	const isTeacherOnly = useIsTeacherOnly()
	const [tab, setTab] = useState<StudentsTab>('current')
	const [search, setSearch] = useState('')
	const [sorting, setSorting] = useState<SortingState>([])
	const [pagination, setPagination] = useState<PaginationState>({
		pageIndex: 0,
		pageSize: 20
	})
	const [createdId, setCreatedId] = useState<string | null>(null)

	const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DELAY_MS)
	// Очистку поиска применяем сразу, без задержки
	const appliedSearch = search.trim() ? debouncedSearch : ''

	const baseParams = {
		tab,
		...toSortParams(sorting),
		limit: pagination.pageSize
	}
	const { data, isPending, isError } = useStudentsPage({
		...baseParams,
		search: appliedSearch,
		offset: pagination.pageIndex * pagination.pageSize
	})

	function resetPage() {
		setPagination(current => ({ ...current, pageIndex: 0 }))
		setCreatedId(null)
	}

	async function showCreated(student: StudentResponse) {
		// Новый ученик активен: показываем его на вкладке «Ученики» без поиска,
		// на той странице, куда он попал при текущей сортировке
		const params: StudentsPageParams = {
			...baseParams,
			tab: 'current',
			offset: 0,
			focusId: student.id
		}
		setTab('current')
		setSearch('')

		try {
			const page = await fetchStudentsPage(params)
			// Кладём в кэш, чтобы таблица показала страницу без второго запроса
			queryClient.setQueryData(
				getStudentsPageQueryKey({
					...params,
					focusId: undefined,
					offset: page.offset
				}),
				page
			)
			setPagination(current => ({
				...current,
				pageIndex: Math.floor(page.offset / current.pageSize)
			}))
			setCreatedId(student.id)
		} catch {
			resetPage()
		}
	}

	const emptyMessage = isPending
		? 'Загрузка учеников…'
		: isError
			? 'Не удалось загрузить учеников.'
			: appliedSearch
				? 'Никого не нашли.'
				: tab === 'archived'
					? 'В архиве никого нет.'
					: undefined

	return (
		<div className='container mx-auto py-10'>
			<div className='mb-6 space-y-1'>
				<h1 className='text-2xl font-semibold'>Ученики</h1>
				<p className='text-muted-foreground text-sm'>
					{isTeacherOnly
						? 'Ваши ученики и сколько оплаченных занятий у них осталось.'
						: 'Контакты, преподаватели и остаток оплаченных занятий. Ученики, которые больше не занимаются, — в архиве.'}
				</p>
			</div>

			<div
				role='tablist'
				aria-label='Статус учеников'
				className='bg-muted inline-flex gap-1 rounded-lg p-1'
			>
				{tabs.map(item => (
					<Button
						key={item.value}
						role='tab'
						aria-selected={tab === item.value}
						variant={tab === item.value ? 'outline' : 'ghost'}
						size='sm'
						className={
							tab === item.value
								? 'bg-background shadow-xs'
								: 'text-muted-foreground'
						}
						onClick={() => {
							setTab(item.value)
							resetPage()
						}}
					>
						{item.label}
					</Button>
				))}
			</div>

			<DataTable
				columns={isTeacherOnly ? teacherColumns : columns}
				data={data?.items ?? []}
				searchColumn='fullName'
				searchPlaceholder='Найти по ФИО, телефону, email...'
				toolbar={
					canManage ? (
						<StudentFormDialog onCreated={showCreated} />
					) : null
				}
				emptyMessage={emptyMessage}
				pageSizeOptions={PAGE_SIZE_OPTIONS}
				getRowId={student => student.id}
				highlightRowId={createdId}
				server={{
					rowCount: data?.total ?? 0,
					pagination,
					onPaginationChange: next => {
						setPagination(next)
						// Иначе подсветка повторится, когда вернёмся на страницу
						setCreatedId(null)
					},
					sorting,
					onSortingChange: next => {
						setSorting(next)
						resetPage()
					},
					search,
					onSearchChange: next => {
						setSearch(next)
						resetPage()
					}
				}}
			/>
		</div>
	)
}
