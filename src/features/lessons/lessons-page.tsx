'use client'

import { ArrowLeft, Plus, Trash2, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'

import { DataTable } from '@/components/data-table'
import { Stat } from '@/components/profile/profile-cards'
import { Button } from '@/components/ui/button'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'

import { formatMoney } from '@/lib/format-money'
import { schoolNow, toSchoolTime } from '@/lib/school-time'

import { useLessons } from './api/use-lessons'
import { CancelLessonDialog } from './cancel-lesson-dialog'
import { getColumns } from './columns'
import { DeleteLessonDialog } from './delete-lesson-dialog'
import {
	type LessonFilters,
	parseLessonFilters,
	serializeLessonFilters,
	toListLessonsQuery
} from './lesson-filters'
import { LessonFormDialog } from './lesson-form-dialog'
import { lessonStatusOptions } from './lesson-options'
import type { LessonResponse } from '@/api/generated/models'
import {
	useCanDeleteLessons,
	useCanManageLessons,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import { formatPeriod } from '@/features/expenses/expense-filters'
import { PeriodFilter } from '@/features/expenses/expenses-filters'
import { useMyTeacher } from '@/features/me/api/use-me'
import { useTeachers } from '@/features/teachers/api/use-teachers'

const ALL = 'all'

function OptionFilter<T extends string>({
	label,
	allLabel,
	options,
	value,
	onChange,
	className = 'w-40'
}: {
	label: string
	allLabel: string
	options: { value: T; label: string }[]
	value: T | null
	onChange: (value: T | null) => void
	className?: string
}) {
	const items = [{ value: ALL, label: allLabel }, ...options]

	return (
		<Select
			items={items}
			value={value ?? ALL}
			onValueChange={next =>
				onChange(next === ALL || next === null ? null : (next as T))
			}
		>
			<SelectTrigger aria-label={label} className={className}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false}>
				<SelectGroup>
					{items.map(option => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	)
}

type DialogState =
	| { type: 'create' }
	| { type: 'edit'; lesson: LessonResponse }
	| { type: 'cancel'; lesson: LessonResponse }
	| { type: 'delete'; lesson: LessonResponse }
	| null

export default function LessonsPage() {
	const router = useRouter()
	const pathname = usePathname()
	const searchParams = useSearchParams()
	const query = searchParams.toString()
	const timezone = useSchoolTimezone()
	const filters = useMemo(
		() => parseLessonFilters(new URLSearchParams(query), timezone),
		[query, timezone]
	)
	const canManage = useCanManageLessons()
	const canDelete = useCanDeleteLessons()
	// Преподаватель видит и вносит только свои занятия
	const isTeacherOnly = useIsTeacherOnly()
	const myTeacher = useMyTeacher(isTeacherOnly).data
	const canAdd = canManage || Boolean(myTeacher)
	const { data, isPending, isError } = useLessons(toListLessonsQuery(filters))
	const teachers = useTeachers('all', !isTeacherOnly)
	const teacherOptions = useMemo(
		() =>
			(teachers.data?.items ?? []).map(teacher => ({
				value: teacher.id,
				label: teacher.fullName
			})),
		[teachers.data]
	)
	const [dialog, setDialog] = useState<DialogState>(null)

	const columns = useMemo(
		() =>
			getColumns({
				canManage,
				canEdit: canManage || isTeacherOnly,
				canDelete,
				showTeacher: !isTeacherOnly,
				timezone,
				onEdit: lesson => setDialog({ type: 'edit', lesson }),
				onCancel: lesson => setDialog({ type: 'cancel', lesson }),
				onDelete: lesson => setDialog({ type: 'delete', lesson })
			}),
		[canManage, canDelete, isTeacherOnly, timezone]
	)

	function updateFilters(next: LessonFilters) {
		const nextQuery = serializeLessonFilters(next, timezone)
		router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
			scroll: false
		})
	}

	// Предстоящие занятия скрыты из общего списка, поэтому новое запланированное
	// показываем фильтром «Запланировано» с сегодняшнего дня по его дату
	function showPlanned(lesson: LessonResponse) {
		updateFilters({
			from: schoolNow(timezone).format('YYYY-MM-DD'),
			to: toSchoolTime(lesson.startsAt, timezone).format('YYYY-MM-DD'),
			teacherId: null,
			status: 'SCHEDULED',
			deleted: false
		})
	}

	const summary = data?.summary
	const currency = data?.items[0]?.currency
	const hasFilters =
		serializeLessonFilters({ ...filters, deleted: false }, timezone) !== ''

	const emptyMessage = isPending
		? 'Загрузка занятий…'
		: isError
			? 'Не удалось загрузить занятия.'
			: filters.deleted
				? 'За выбранный период удалённых занятий нет.'
				: 'За выбранный период занятий нет.'

	function closeDialog(open: boolean) {
		if (!open) setDialog(null)
	}

	return (
		<div className='container mx-auto flex flex-col gap-6 py-10'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
				<div className='space-y-1'>
					<h1 className='text-2xl font-semibold'>
						{filters.deleted ? 'Удалённые занятия' : 'Занятия'}
					</h1>
					<p className='text-muted-foreground text-sm'>
						{filters.deleted
							? 'Занятия, внесённые по ошибке. Они не учитываются в списаниях, начислениях и итогах.'
							: isTeacherOnly
								? 'Ваши занятия и начисления за них. Предстоящие — в календаре.'
								: 'Занятия со списаниями у учеников и начислениями преподавателям. Предстоящие — в календаре.'}
					</p>
				</div>
				{filters.deleted ? (
					<Button
						size='lg'
						variant='outline'
						onClick={() =>
							updateFilters({ ...filters, deleted: false })
						}
					>
						<ArrowLeft data-icon='inline-start' />
						Все занятия
					</Button>
				) : canAdd ? (
					<Button
						size='lg'
						onClick={() => setDialog({ type: 'create' })}
					>
						<Plus data-icon='inline-start' />
						Добавить занятие
					</Button>
				) : null}
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				<PeriodFilter
					from={filters.from}
					to={filters.to}
					onChange={period =>
						updateFilters({ ...filters, ...period })
					}
				/>
				{isTeacherOnly ? null : (
					<OptionFilter
						label='Преподаватель'
						allLabel='Все преподаватели'
						options={teacherOptions}
						value={filters.teacherId}
						onChange={teacherId =>
							updateFilters({ ...filters, teacherId })
						}
						className='w-56'
					/>
				)}
				{filters.deleted ? null : (
					<OptionFilter
						label='Статус'
						allLabel='Все статусы'
						options={lessonStatusOptions}
						value={filters.status}
						onChange={status =>
							updateFilters({ ...filters, status })
						}
					/>
				)}
				{hasFilters ? (
					<Button
						variant='ghost'
						onClick={() =>
							updateFilters({
								...parseLessonFilters(
									new URLSearchParams(),
									timezone
								),
								deleted: filters.deleted
							})
						}
					>
						Сбросить
						<X data-icon='inline-end' />
					</Button>
				) : null}
				{/* Удалённые не смешиваются с основным списком — только отдельный просмотр */}
				{!filters.deleted && summary && summary.deletedCount > 0 ? (
					<Button
						variant='ghost'
						className='text-muted-foreground sm:ml-auto'
						onClick={() =>
							updateFilters({
								...filters,
								status: null,
								deleted: true
							})
						}
					>
						<Trash2 data-icon='inline-start' />
						Удалённые · {summary.deletedCount}
					</Button>
				) : null}
			</div>

			{filters.deleted ? null : (
				<section
					aria-label={`Итоги · ${formatPeriod(filters.from, filters.to)}`}
					className='grid gap-3 sm:grid-cols-3'
				>
					<Stat
						label='Проведено занятий'
						value={
							summary
								? summary.missedCount
									? `${summary.lessonsCount} · пропусков ${summary.missedCount}`
									: String(summary.lessonsCount)
								: '—'
						}
					/>
					<Stat
						label={
							isTeacherOnly
								? 'Мой заработок'
								: 'Начислено преподавателям'
						}
						value={
							summary
								? formatMoney(summary.teacherPayTotal, currency)
								: '—'
						}
						tone='accent'
					/>
					<Stat
						label='Отменено'
						value={summary ? String(summary.canceledCount) : '—'}
					/>
				</section>
			)}

			<div>
				<DataTable
					columns={columns}
					data={data?.items ?? []}
					searchColumn='student'
					searchPlaceholder='Найти по ученику...'
					emptyMessage={emptyMessage}
				/>
				{data && data.total > data.items.length ? (
					<p className='text-muted-foreground text-sm'>
						Показаны последние {data.items.length} из {data.total}{' '}
						занятий. Сузьте период, чтобы увидеть остальные; итоги
						посчитаны по всем.
					</p>
				) : null}
			</div>

			{canAdd ? (
				<LessonFormDialog
					ownTeacher={isTeacherOnly ? myTeacher : undefined}
					open={dialog?.type === 'create'}
					onOpenChange={closeDialog}
					onShowPlanned={showPlanned}
				/>
			) : null}
			{dialog?.type === 'edit' ? (
				<LessonFormDialog
					lesson={dialog.lesson}
					open
					onOpenChange={closeDialog}
				/>
			) : null}
			{dialog?.type === 'delete' ? (
				<DeleteLessonDialog
					lesson={dialog.lesson}
					open
					onOpenChange={closeDialog}
				/>
			) : null}
			{dialog?.type === 'cancel' ? (
				<CancelLessonDialog
					lesson={dialog.lesson}
					open
					onOpenChange={closeDialog}
				/>
			) : null}
		</div>
	)
}
