import dayjs, { type Dayjs } from 'dayjs'

export type CalendarView = 'week' | 'day'

export type CalendarFilters = {
	/** Day on the school calendar, YYYY-MM-DD. */
	date: string
	view: CalendarView
	teacherId: string | null
}

export const DAY_FORMAT = 'YYYY-MM-DD'

export function parseCalendarFilters(
	params: URLSearchParams,
	today: string
): CalendarFilters {
	const date = params.get('date') ?? ''

	return {
		date:
			/^\d{4}-\d{2}-\d{2}$/.test(date) && dayjs(date).isValid()
				? date
				: today,
		view: params.get('view') === 'day' ? 'day' : 'week',
		teacherId: params.get('teacherId')
	}
}

export function serializeCalendarFilters(
	filters: CalendarFilters,
	today: string
) {
	const params = new URLSearchParams()

	if (filters.date !== today) params.set('date', filters.date)
	if (filters.view !== 'week') params.set('view', filters.view)
	if (filters.teacherId) params.set('teacherId', filters.teacherId)

	return params.toString()
}

/** Days on screen (YYYY-MM-DD): one day or the week from Monday to Sunday. */
export function getVisibleDays({
	date,
	view
}: Pick<CalendarFilters, 'date' | 'view'>): string[] {
	const day = dayjs(date)

	if (view === 'day') return [date]

	const monday = day.subtract((day.day() + 6) % 7, 'day')

	return Array.from({ length: 7 }, (_, index) =>
		monday.add(index, 'day').format(DAY_FORMAT)
	)
}

function capitalize(value: string) {
	return value.charAt(0).toUpperCase() + value.slice(1)
}

export function formatVisibleDays(days: string[]) {
	const first = dayjs(days[0]).locale('ru')
	const last = dayjs(days.at(-1)).locale('ru')

	if (days.length === 1) return capitalize(first.format('dddd, D MMMM'))

	const sameMonth = (a: Dayjs, b: Dayjs) => a.isSame(b, 'month')

	return `${first.format(sameMonth(first, last) ? 'D' : 'D MMMM')} – ${last.format('D MMMM YYYY')}`
}
