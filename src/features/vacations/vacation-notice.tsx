'use client'

import { useVacations } from './api/use-vacations'
import {
	findVacation,
	formatVacationDays,
	getVacationName
} from './vacation-format'

/** Warns that a lesson is being planned on a vacation of the student or school. */
export function VacationNotice({
	studentId,
	date
}: {
	studentId: string
	date: string
}) {
	const vacation = findVacation(
		useVacations(studentId || undefined).data?.items ?? [],
		date
	)

	if (!vacation) return null

	return (
		<p
			role='status'
			className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100'
		>
			{vacation.studentId
				? 'У ученика каникулы'
				: `${getVacationName(vacation)} (вся школа)`}
			: {formatVacationDays(vacation)}. Занятие всё равно можно поставить.
		</p>
	)
}
