import { cookies } from 'next/headers'
import { cache } from 'react'

import { SESSION_COOKIE_NAMES } from './session-cookie'
import type { AuthSessionResponse } from '@/api/generated/models'

/**
 * Server-side session check. Forwards the incoming cookies to `/auth/me` and
 * returns the session, or `null` if the user is not authenticated. Throws when
 * the API is unavailable.
 */
export const getSession = cache(
	async (): Promise<AuthSessionResponse | null> => {
		const cookieStore = await cookies()
		const hasSessionCookie = SESSION_COOKIE_NAMES.some(name =>
			cookieStore.has(name)
		)

		if (!hasSessionCookie) {
			return null
		}

		const response = await fetch(
			`${process.env.NEXT_PUBLIC_API_URL}/auth/me`,
			{
				headers: {
					Accept: 'application/json',
					cookie: cookieStore.toString()
				},
				cache: 'no-store'
			}
		)

		if (response.status === 401) {
			return null
		}
		// Сбой API — не выход из системы: покажется страница ошибки с повтором,
		// и адрес страницы сохранится
		if (!response.ok) {
			throw new Error(`Session check failed: ${response.status}`)
		}

		return (await response.json()) as AuthSessionResponse
	}
)
