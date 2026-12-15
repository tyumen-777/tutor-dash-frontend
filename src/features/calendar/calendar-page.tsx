'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { ChevronLeft, ChevronRight, CircleAlert, Plus } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'

import { useIsMobile } from '@/hooks/use-mobile'

import {
	formatTimezoneCity,
	fromSchoolTime,
	getBrowserTimezone,
	toSchoolTime
} from '@/lib/school-time'
import { cn } from '@/lib/utils'

import { useCalendar } from './api/use-calendar'
import {
	type CalendarFilters,
	type CalendarView,
	DAY_FORMAT,
	formatVisibleDays,
	getVisibleDays,
	parseCalendarFilters,
	serializeCalendarFilters
} from './calendar-filters'
import { type CalendarColumn, CalendarGrid } from './calendar-grid'
import {
	LESSON_STATE_LABELS,
	LESSON_STATE_STYLES,
	type LessonState
} from './calendar-layout'
import { CalendarList } from './calendar-list'
import { LessonDetailsDialog } from './lesson-details-dialog'
import { type LessonSlot, PlanLessonDialog } from './plan-lesson-dialog'
import type { LessonResponse } from '@/api/generated/models'
import {
	useCanManageLessons,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import { CancelLessonDialog } from '@/features/lessons/cancel-lesson-dialog'
import { LessonFormDialog } from '@/features/lessons/lesson-form-dialog'
import { useTeachers } from '@/features/teachers/api/use-teachers'

const ALL = 'all'
const VIEWS: { value: CalendarView; label: string }[] = [
	{ value: 'week', label: 'Неделя' },
	{ value: 'day', label: 'День' }
]

type DialogState =
	| { type: 'plan'; slot?: LessonSlot }
	| {
			type: 'details' | 'reschedule' | 'edit' | 'cancel'
			lesson: LessonResponse
	  }
	| null

/** Current time on the school clock, updated every minute. */
function useSchoolClock(timezone: string) {
	const [now, setNow] = useState(() => dayjs())

	useEffect(() => {
		const timer = setInterval(() => setNow(dayjs()), 60_000)

		return () => clearInterval(timer)
	}, [])

	return now.tz(timezone)
}

export default function CalendarPage() {
	const router = useRouter()
	const pathname = usePathname()
	const query = useSearchParams().toString()
	const timezone = useSchoolTimezone()
	const now = useSchoolClock(timezone)
	const today = now.format(DAY_FORMAT)
	const filters = useMemo(
		() => parseCalendarFilters(new URLSearchParams(query), today),
		[query, today]
	)
	const days = getVisibleDays(filters)
	const canManage = useCanManageLessons()
	const isTeacherOnly = useIsTeacherOnly()
	const isMobile = useIsMobile()
	const { data, isPending, isError, refetch } = useCalendar({
		from: days[0],
		to: days[days.length - 1],
		teacherId: filters.teacherId ?? undefined
	})
	const teachers = useTeachers('active', !isTeacherOnly)
	const teacherItems = [
		{ value: ALL, label: 'Все преподаватели' },
		...(teachers.data?.items ?? []).map(teacher => ({
			value: teacher.id,
			label: teacher.fullName
		}))
	]
	const [dialog, setDialog] = useState<DialogState>(null)

	const lessons = data?.items ?? []
	const dayOf = (lesson: LessonResponse) =>
		toSchoolTime(lesson.startsAt, timezone).format(DAY_FORMAT)
	const byDay = days.map(date => ({
		date,
		isToday: date === today,
		lessons: lessons.filter(lesson => dayOf(lesson) === date)
	}))
	const showTeacher = !isTeacherOnly && !filters.teacherId
	const unmarked = data?.unmarked
	const oldestUnmarked = unmarked?.oldestStartsAt

	function updateFilters(next: Partial<CalendarFilters>) {
		const nextQuery = serializeCalendarFilters(
			{ ...filters, ...next },
			today
		)
		router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
			scroll: false
		})
	}

	function shift(direction: 1 | -1) {
		updateFilters({
			date: dayjs(filters.date)
				.add(direction * days.length, 'day')
				.format(DAY_FORMAT)
		})
	}

	// В режиме дня колонки — преподаватели, у которых есть занятия
	function getColumns(): CalendarColumn[] {
		if (filters.view === 'week' || !showTeacher) {
			return byDay.map(day => ({
				...day,
				key: day.date,
				title: dayjs(day.date).locale('ru').format('dd, D MMM'),
				teacherId: filters.teacherId ?? undefined
			}))
		}

		const [day] = byDay
		const names = new Map(
			day.lessons.map(({ teacher }) => [teacher.id, teacher.fullName])
		)

		if (names.size === 0)
			return [{ ...day, key: day.date, title: 'Занятий нет' }]

		return [...names]
			.sort((a, b) => a[1].localeCompare(b[1], 'ru'))
			.map(([teacherId, title]) => ({
				...day,
				key: teacherId,
				title,
				teacherId,
				lessons: day.lessons.filter(
					lesson => lesson.teacher.id === teacherId
				)
			}))
	}

	function handleSlotClick(column: CalendarColumn, time: string) {
		const isPast = !fromSchoolTime(column.date, time, timezone).isAfter(
			dayjs()
		)

		// Прошедшее время не подставляем: запланировать его нельзя
		setDialog({
			type: 'plan',
			slot: {
				teacherId: column.teacherId,
				...(isPast ? {} : { date: column.date, time })
			}
		})
	}

	function closeDialog() {
		setDialog(null)
	}

	return (
		<div className='container mx-auto flex flex-col gap-4 py-10'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
				<div className='space-y-1'>
					<h1 className='text-2xl font-semibold'>Календарь</h1>
					<p className='text-muted-foreground text-sm'>
						{isTeacherOnly
							? 'Ваше расписание. После занятия отметьте, состоялось ли оно.'
							: 'Расписание школы. После занятия отметьте, состоялось ли оно.'}
						{timezone !== getBrowserTimezone()
							? ` Время школы: ${formatTimezoneCity(timezone)}, ${now.format('HH:mm')}.`
							: ''}
					</p>
				</div>
				{canManage ? (
					<Button
						size='lg'
						onClick={() =>
							setDialog({
								type: 'plan',
								slot: {
									teacherId: filters.teacherId ?? undefined
								}
							})
						}
					>
						<Plus data-icon='inline-start' />
						Запланировать
					</Button>
				) : null}
			</div>

			{unmarked && unmarked.count > 0 && oldestUnmarked ? (
				<div
					role='status'
					className='flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100'
				>
					<CircleAlert className='size-4 shrink-0' aria-hidden />
					<span>Ждут отметки: {unmarked.count}</span>
					<Button
						variant='link'
						className='h-auto p-0 text-current underline'
						onClick={() =>
							updateFilters({
								date: toSchoolTime(
									oldestUnmarked,
									timezone
								).format(DAY_FORMAT)
							})
						}
					>
						Показать самое раннее
					</Button>
				</div>
			) : null}

			<div className='flex flex-wrap items-center gap-2'>
				<Button
					variant='outline'
					size='icon'
					aria-label='Назад'
					onClick={() => shift(-1)}
				>
					<ChevronLeft />
				</Button>
				<Button
					variant='outline'
					size='icon'
					aria-label='Вперёд'
					onClick={() => shift(1)}
				>
					<ChevronRight />
				</Button>
				<Button
					variant='outline'
					onClick={() => updateFilters({ date: today })}
				>
					Сегодня
				</Button>
				<h2 aria-live='polite' className='px-1 font-medium'>
					{formatVisibleDays(days)}
				</h2>
				<div className='flex flex-wrap items-center gap-2 sm:ml-auto'>
					{isTeacherOnly ? null : (
						<Select
							items={teacherItems}
							value={filters.teacherId ?? ALL}
							onValueChange={value =>
								updateFilters({
									teacherId:
										value === ALL || value === null
											? null
											: value
								})
							}
						>
							<SelectTrigger
								aria-label='Преподаватель'
								className='w-56'
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent alignItemWithTrigger={false}>
								<SelectGroup>
									{teacherItems.map(option => (
										<SelectItem
											key={option.value}
											value={option.value}
										>
											{option.label}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
					)}
					<div
						role='group'
						aria-label='Вид'
						className='bg-muted flex rounded-lg p-1'
					>
						{VIEWS.map(view => (
							<button
								key={view.value}
								type='button'
								aria-pressed={filters.view === view.value}
								onClick={() =>
									updateFilters({ view: view.value })
								}
								className={cn(
									'h-7 rounded-md px-3 text-sm font-medium',
									filters.view === view.value
										? 'bg-background shadow-sm'
										: 'text-muted-foreground hover:text-foreground'
								)}
							>
								{view.label}
							</button>
						))}
					</div>
				</div>
			</div>

			{isError ? (
				<div className='flex flex-col items-start gap-3 rounded-lg border p-6 text-sm'>
					<p role='alert'>Не удалось загрузить календарь.</p>
					<Button variant='outline' onClick={() => void refetch()}>
						Повторить
					</Button>
				</div>
			) : isPending ? (
				<p className='text-muted-foreground py-10 text-center text-sm'>
					Загрузка занятий…
				</p>
			) : isMobile ? (
				<CalendarList
					days={byDay}
					timezone={timezone}
					now={now}
					showTeacher={showTeacher}
					onLessonClick={lesson =>
						setDialog({ type: 'details', lesson })
					}
				/>
			) : (
				<CalendarGrid
					columns={getColumns()}
					timezone={timezone}
					now={now}
					showTeacher={showTeacher && filters.view === 'week'}
					onLessonClick={lesson =>
						setDialog({ type: 'details', lesson })
					}
					onSlotClick={canManage ? handleSlotClick : undefined}
				/>
			)}

			<ul
				className='flex flex-wrap gap-2 text-xs'
				aria-label='Обозначения'
			>
				{(Object.keys(LESSON_STATE_LABELS) as LessonState[]).map(
					state => (
						<li
							key={state}
							className={cn(
								'rounded-md border px-2 py-0.5',
								LESSON_STATE_STYLES[state]
							)}
						>
							{LESSON_STATE_LABELS[state]}
						</li>
					)
				)}
			</ul>

			{dialog?.type === 'plan' ? (
				<PlanLessonDialog slot={dialog.slot} onClose={closeDialog} />
			) : null}
			{dialog?.type === 'reschedule' ? (
				<PlanLessonDialog
					lesson={dialog.lesson}
					onClose={closeDialog}
				/>
			) : null}
			{dialog?.type === 'details' ? (
				<LessonDetailsDialog
					lesson={dialog.lesson}
					onClose={closeDialog}
					onReschedule={() =>
						setDialog({ ...dialog, type: 'reschedule' })
					}
					onEdit={() => setDialog({ ...dialog, type: 'edit' })}
					onCancel={() => setDialog({ ...dialog, type: 'cancel' })}
				/>
			) : null}
			{dialog?.type === 'edit' ? (
				<LessonFormDialog
					lesson={dialog.lesson}
					open
					onOpenChange={open => (open ? undefined : closeDialog())}
				/>
			) : null}
			{dialog?.type === 'cancel' ? (
				<CancelLessonDialog
					lesson={dialog.lesson}
					open
					onOpenChange={open => (open ? undefined : closeDialog())}
				/>
			) : null}
		</div>
	)
}
