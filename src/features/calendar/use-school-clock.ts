'use client'

import dayjs from 'dayjs'
import { useEffect, useState } from 'react'

import '@/lib/school-time'

/** Current time on the school clock, updated every minute. */
export function useSchoolClock(timezone: string) {
	const [now, setNow] = useState(() => dayjs())

	useEffect(() => {
		const timer = setInterval(() => setNow(dayjs()), 60_000)

		return () => clearInterval(timer)
	}, [])

	return now.tz(timezone)
}
