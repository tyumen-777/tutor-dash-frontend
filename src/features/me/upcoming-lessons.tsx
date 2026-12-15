'use client'

import dayjs from 'dayjs'
import { CalendarClock } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { SectionCard } from '@/components/profile/profile-cards'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

import { toSchoolTime } from '@/lib/school-time'

import type { LessonResponse } from '@/api/generated/models'
import { useCalendar } from '@/features/calendar/api/use-calendar'
import { DAY_FORMAT } from '@/features/calendar/calendar-filters'
import { getLessonState } from '@/features/calendar/calendar-layout'
import { CalendarList } from '@/features/calendar/calendar-list'
import { LessonDialogs } from '@/features/calendar/lesson-dialogs'
import { useSchoolClock } from '@/features/calendar/use-school-clock'

const DAYS_AROUND = 7

/**
 * What the teacher needs right now: lessons of the past week still waiting
 * for a mark, today and the next day with lessons. A lesson opens its card,
 * where it is marked as held or missed.
 */
export function UpcomingLessons({
	teacherId,
	timezone
}: {
	teacherId: string
	timezone: string
}) {
	const now = useSchoolClock(timezone)
	const today = now.format(DAY_FORMAT)
	const { data, isPending, isError, refetch } = useCalendar({
		from: dayjs(today).subtract(DAYS_AROUND, 'day').format(DAY_FORMAT),
		to: dayjs(today).add(DAYS_AROUND, 'day').format(DAY_FORMAT),
		teacherId
	})
	const [opened, setOpened] = useState<LessonResponse | null>(null)

	const byDate = new Map<string, LessonResponse[]>()

	for (const lesson of data?.items ?? []) {
		const date = toSchoolTime(lesson.startsAt, timezone).format(DAY_FORMAT)
		// За прошлые дни важны только занятия без отметки
		const isRelevant =
			date >= today || getLessonState(lesson, now) === 'unmarked'

		if (isRelevant) {
			byDate.set(date, [...(byDate.get(date) ?? []), lesson])
		}
	}

	const dates = [...byDate.keys()].sort()
	const nextDate = dates.find(date => date > today)
	const days = [
		...dates.filter(date => date < today),
		today,
		...(nextDate ? [nextDate] : [])
	].map(date => ({
		date,
		isToday: date === today,
		lessons: byDate.get(date) ?? []
	}))

	const unmarkedShown = (data?.items ?? []).filter(
		lesson => getLessonState(lesson, now) === 'unmarked'
	).length
	const olderUnmarked = Math.max(
		0,
		(data?.unmarked.count ?? 0) - unmarkedShown
	)
	const oldest = data?.unmarked.oldestStartsAt

	return (
		<SectionCard
			title='Ближайшие занятия'
			description='Нажмите на занятие, чтобы отметить, состоялось ли оно.'
			icon={CalendarClock}
		>
			{isPending ? (
				<Skeleton className='h-32 w-full rounded-md' />
			) : isError ? (
				<div className='flex flex-col items-start gap-3 text-sm'>
					<p role='alert'>Не удалось загрузить занятия.</p>
					<Button
						variant='outline'
						size='sm'
						onClick={() => void refetch()}
					>
						Повторить
					</Button>
				</div>
			) : (
				<div className='grid gap-4'>
					{olderUnmarked > 0 && oldest ? (
						<p
							role='status'
							className='rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950'
						>
							Более ранние занятия без отметки: {olderUnmarked}.{' '}
							<Link
								href={`/calendar?date=${toSchoolTime(oldest, timezone).format(DAY_FORMAT)}`}
								className='font-medium underline'
							>
								Показать в календаре
							</Link>
						</p>
					) : null}
					<CalendarList
						days={days}
						timezone={timezone}
						now={now}
						showTeacher={false}
						onLessonClick={setOpened}
					/>
					<Button
						variant='outline'
						size='sm'
						nativeButton={false}
						className='justify-self-start'
						render={<Link href='/calendar' />}
					>
						Весь календарь
					</Button>
				</div>
			)}

			{opened ? (
				<LessonDialogs
					lesson={opened}
					onClose={() => setOpened(null)}
				/>
			) : null}
		</SectionCard>
	)
}
