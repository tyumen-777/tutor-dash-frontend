import { Suspense } from 'react'

import { Skeleton } from '@/components/ui/skeleton'

import CalendarPage from '@/features/calendar/calendar-page'

export default function Calendar() {
	return (
		// useSearchParams внутри страницы требует Suspense-границы
		<Suspense fallback={<Skeleton className='m-10 h-96' />}>
			<CalendarPage />
		</Suspense>
	)
}
