'use client'

import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'

import { cn } from '@/lib/utils'

import {
	LESSON_STATE_LABELS,
	LESSON_STATE_STYLES,
	formatLessonTime,
	getLessonState
} from './calendar-layout'
import type { LessonResponse } from '@/api/generated/models'
import { getStudentFullName } from '@/features/students/format'

/** Phone version of the calendar: lessons grouped by day. */
export function CalendarList({
	days,
	timezone,
	now,
	showTeacher,
	onLessonClick
}: {
	days: { date: string; isToday: boolean; lessons: LessonResponse[] }[]
	timezone: string
	now: Dayjs
	showTeacher: boolean
	onLessonClick: (lesson: LessonResponse) => void
}) {
	return (
		<div className='flex flex-col gap-5'>
			{days.map(day => (
				<section key={day.date}>
					<h2
						className={cn(
							'mb-2 text-sm font-medium first-letter:uppercase',
							day.isToday && 'text-primary'
						)}
					>
						{dayjs(day.date).locale('ru').format('dddd, D MMMM')}
						{day.isToday ? ' · сегодня' : ''}
					</h2>
					{day.lessons.length ? (
						<ul className='flex flex-col gap-2'>
							{day.lessons.map(lesson => {
								const state = getLessonState(lesson, now)

								return (
									<li key={lesson.id}>
										<button
											type='button'
											onClick={() =>
												onLessonClick(lesson)
											}
											className={cn(
												'flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm',
												LESSON_STATE_STYLES[state]
											)}
										>
											<span className='shrink-0 tabular-nums'>
												{formatLessonTime(
													lesson,
													timezone
												)}
											</span>
											<span className='min-w-0 flex-1'>
												<span className='block truncate font-medium'>
													{lesson.student
														? getStudentFullName(
																lesson.student
															)
														: 'Без ученика'}
												</span>
												{showTeacher ? (
													<span className='block truncate text-xs opacity-80'>
														{
															lesson.teacher
																.fullName
														}
													</span>
												) : null}
											</span>
											<span className='shrink-0 text-xs'>
												{LESSON_STATE_LABELS[state]}
											</span>
										</button>
									</li>
								)
							})}
						</ul>
					) : (
						<p className='text-muted-foreground text-sm'>
							Занятий нет
						</p>
					)}
				</section>
			))}
		</div>
	)
}
