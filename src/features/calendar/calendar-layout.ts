import type { Dayjs } from 'dayjs'

import { toSchoolTime } from '@/lib/school-time'

import type { LessonResponse } from '@/api/generated/models'

export type LessonState = 'planned' | 'unmarked' | 'held' | 'missed'

export const LESSON_STATE_LABELS: Record<LessonState, string> = {
	planned: 'Запланировано',
	unmarked: 'Ждёт отметки',
	held: 'Проведено',
	missed: 'Пропуск'
}

export const LESSON_STATE_STYLES: Record<LessonState, string> = {
	planned:
		'border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100',
	unmarked:
		'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
	held: 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100',
	missed: 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
}

export function getLessonState(
	lesson: LessonResponse,
	now: Dayjs
): LessonState {
	if (lesson.status === 'COMPLETED') {
		return lesson.attendance === 'MISSED' ? 'missed' : 'held'
	}

	const endsAt = Date.parse(lesson.startsAt) + lesson.durationMin * 60_000

	return endsAt <= now.valueOf() ? 'unmarked' : 'planned'
}

/** Minutes from midnight on the school clock. */
export function getStartMinute(lesson: LessonResponse, timezone: string) {
	const startsAt = toSchoolTime(lesson.startsAt, timezone)

	return startsAt.hour() * 60 + startsAt.minute()
}

export function formatLessonTime(lesson: LessonResponse, timezone: string) {
	const startsAt = toSchoolTime(lesson.startsAt, timezone)

	return `${startsAt.format('HH:mm')}–${startsAt.add(lesson.durationMin, 'minute').format('HH:mm')}`
}

const DEFAULT_FIRST_HOUR = 9
const DEFAULT_LAST_HOUR = 20

/** Working hours, widened when there are earlier or later lessons. */
export function getHourRange(lessons: LessonResponse[], timezone: string) {
	const starts = lessons.map(lesson => getStartMinute(lesson, timezone))
	const ends = lessons.map(
		(lesson, index) => starts[index] + lesson.durationMin
	)

	return {
		firstHour: Math.min(
			DEFAULT_FIRST_HOUR,
			...starts.map(minute => Math.floor(minute / 60))
		),
		lastHour: Math.min(
			24,
			Math.max(
				DEFAULT_LAST_HOUR,
				...ends.map(minute => Math.ceil(minute / 60))
			)
		)
	}
}

export type PlacedLesson = {
	lesson: LessonResponse
	startMinute: number
	lane: number
	lanes: number
}

/**
 * Puts lessons of different teachers that overlap in time side by side.
 * Lanes are counted within a group of overlapping lessons, so a lone lesson
 * still takes the full width.
 */
export function placeLessons(
	lessons: LessonResponse[],
	timezone: string
): PlacedLesson[] {
	const sorted = lessons
		.map(lesson => ({
			lesson,
			startMinute: getStartMinute(lesson, timezone)
		}))
		.sort((a, b) => a.startMinute - b.startMinute)
	const placed: PlacedLesson[] = []
	let group: PlacedLesson[] = []
	let laneEnds: number[] = []

	function closeGroup() {
		for (const item of group) item.lanes = laneEnds.length
		placed.push(...group)
		group = []
		laneEnds = []
	}

	for (const { lesson, startMinute } of sorted) {
		if (laneEnds.every(end => end <= startMinute)) closeGroup()

		const free = laneEnds.findIndex(end => end <= startMinute)
		const lane = free === -1 ? laneEnds.length : free

		laneEnds[lane] = startMinute + lesson.durationMin
		group.push({ lesson, startMinute, lane, lanes: 1 })
	}

	closeGroup()

	return placed
}
