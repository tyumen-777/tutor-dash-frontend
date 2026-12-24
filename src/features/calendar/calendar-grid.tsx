'use client'

import type { Dayjs } from 'dayjs'
import { Repeat } from 'lucide-react'

import { cn } from '@/lib/utils'

import {
	LESSON_STATE_LABELS,
	LESSON_STATE_STYLES,
	formatLessonTime,
	getHourRange,
	getLessonState,
	placeLessons
} from './calendar-layout'
import type { LessonResponse } from '@/api/generated/models'
import { getStudentFullName } from '@/features/students/format'

// 30 минут вмещают две строки текста: имя и время
const HOUR_HEIGHT = 80
const SHORT_LESSON_MIN = 30

// Штриховка: день каникул видно и без подписи, а занятия на ней читаются
const VACATION_BACKGROUND =
	'bg-[repeating-linear-gradient(135deg,var(--muted)_0_6px,transparent_6px_12px)]'

export type CalendarColumn = {
	key: string
	title: string
	subtitle?: string
	/** YYYY-MM-DD */
	date: string
	teacherId?: string
	isToday: boolean
	/** Name of the school vacation on this day. */
	vacation?: string
	lessons: LessonResponse[]
}

/**
 * Time grid: days of the week or teachers of one day as columns. Empty hours
 * are clickable when `onSlotClick` is set.
 */
export function CalendarGrid({
	columns,
	timezone,
	now,
	showTeacher,
	onLessonClick,
	onSlotClick
}: {
	columns: CalendarColumn[]
	timezone: string
	now: Dayjs
	showTeacher: boolean
	onLessonClick: (lesson: LessonResponse) => void
	onSlotClick?: (column: CalendarColumn, time: string) => void
}) {
	const { firstHour, lastHour } = getHourRange(
		columns.flatMap(column => column.lessons),
		timezone
	)
	const hours = Array.from(
		{ length: lastHour - firstHour },
		(_, index) => firstHour + index
	)
	const template = {
		gridTemplateColumns: `3.5rem repeat(${columns.length}, minmax(7rem, 1fr))`
	}
	const toTop = (minute: number) =>
		((minute - firstHour * 60) / 60) * HOUR_HEIGHT
	const nowMinute = now.hour() * 60 + now.minute()
	const showNow = nowMinute >= firstHour * 60 && nowMinute <= lastHour * 60

	return (
		<div className='bg-card overflow-x-auto rounded-lg border'>
			<div className='min-w-fit'>
				<div className='grid border-b' style={template}>
					<div />
					{columns.map(column => (
						<div
							key={column.key}
							className='min-w-0 border-l px-2 py-2 text-center'
						>
							<p
								className={cn(
									'truncate text-sm font-medium',
									column.isToday && 'text-primary'
								)}
							>
								{column.title}
							</p>
							{column.subtitle ? (
								<p
									title={column.subtitle}
									className='text-muted-foreground truncate text-xs'
								>
									{column.subtitle}
								</p>
							) : null}
						</div>
					))}
				</div>

				<div className='grid' style={template}>
					<div>
						{hours.map(hour => (
							<div
								key={hour}
								style={{ height: HOUR_HEIGHT }}
								className='text-muted-foreground border-b px-2 pt-1 text-right text-xs tabular-nums last:border-b-0'
							>
								{hour}:00
							</div>
						))}
					</div>
					{columns.map(column => (
						<div
							key={column.key}
							className={cn(
								'relative min-w-0 border-l',
								column.isToday && 'bg-muted/40',
								column.vacation && VACATION_BACKGROUND
							)}
						>
							{hours.map(hour => {
								const time = `${String(hour).padStart(2, '0')}:00`
								const className = 'block w-full border-b'

								return onSlotClick ? (
									<button
										key={hour}
										type='button'
										// Клавиатурой занятие планируют кнопкой над сеткой:
										// иначе Tab проходил бы через каждый час недели
										tabIndex={-1}
										aria-label={`Запланировать: ${column.title}, ${time}`}
										style={{ height: HOUR_HEIGHT }}
										className={cn(
											className,
											'hover:bg-muted'
										)}
										onClick={() =>
											onSlotClick(column, time)
										}
									/>
								) : (
									<div
										key={hour}
										style={{ height: HOUR_HEIGHT }}
										className={className}
									/>
								)
							})}

							{placeLessons(column.lessons, timezone).map(
								({ lesson, startMinute, lane, lanes }) => {
									const state = getLessonState(lesson, now)
									const student = lesson.student
										? getStudentFullName(lesson.student)
										: 'Без ученика'
									const time = formatLessonTime(
										lesson,
										timezone
									)
									// Преподаватель короткого занятия — в подсказке
									const isShort =
										lesson.durationMin <= SHORT_LESSON_MIN

									return (
										<button
											key={lesson.id}
											type='button'
											aria-label={`${student}, ${time}, ${lesson.teacher.fullName}, ${LESSON_STATE_LABELS[state]}`}
											title={`${student}, ${time}, ${lesson.teacher.fullName}`}
											onClick={() =>
												onLessonClick(lesson)
											}
											style={{
												top: toTop(startMinute) + 1,
												height:
													(lesson.durationMin / 60) *
														HOUR_HEIGHT -
													3,
												left: `calc(${(lane / lanes) * 100}% + 2px)`,
												width: `calc(${100 / lanes}% - 4px)`
											}}
											className={cn(
												'absolute flex flex-col overflow-hidden rounded-md border px-1.5 text-left text-xs leading-4 hover:z-10 hover:shadow-md focus-visible:z-10 focus-visible:ring-2 focus-visible:outline-none',
												!isShort && 'py-0.5',
												LESSON_STATE_STYLES[state]
											)}
										>
											<span className='shrink-0 truncate font-medium'>
												{student}
											</span>
											<span className='shrink-0 truncate tabular-nums'>
												{/* В узкой карточке помещается только начало */}
												{lanes > 1
													? time.split('–')[0]
													: time}
												{lesson.scheduleRuleId &&
												lanes === 1 ? (
													<Repeat
														aria-hidden
														className='ml-1 inline size-3 opacity-60'
													/>
												) : null}
											</span>
											{showTeacher && !isShort ? (
												<span className='shrink-0 truncate opacity-80'>
													{lesson.teacher.fullName}
												</span>
											) : null}
										</button>
									)
								}
							)}

							{column.isToday && showNow ? (
								<div
									aria-hidden='true'
									style={{ top: toTop(nowMinute) }}
									className='pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500'
								/>
							) : null}
						</div>
					))}
				</div>
			</div>
		</div>
	)
}
