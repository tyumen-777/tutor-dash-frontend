import { isAxiosError } from 'axios'

import { backendAuthControllerLogin } from '@/api/generated/backend-auth/backend-auth'
import type { LoginRequest } from '@/api/generated/models'
import { getSafeRedirectPath } from '@/features/auth/redirect'

/**
 * Signs in from the browser console, also over an existing session:
 * `$d.authUser({ email: '…', password: '…' })`
 */
async function authUser(credentials: LoginRequest) {
	try {
		const { session } = await backendAuthControllerLogin(credentials)
		const from =
			window.location.pathname === '/login'
				? new URLSearchParams(window.location.search).get('from')
				: null

		// Full reload on purpose: it drops the previous user's query cache.
		window.location.assign(
			session.activeOrganizationId
				? getSafeRedirectPath(from ?? undefined)
				: '/select-organization'
		)

		return 'Вход выполнен'
	} catch (error) {
		if (!isAxiosError(error)) throw error

		const status = error.response?.status

		if (status === 400 || status === 401) {
			return 'Неверная почта или пароль'
		}

		return status
			? `Не удалось войти: ошибка ${status}`
			: 'Не удалось связаться с сервером'
	}
}

Object.assign(window, { $d: { authUser } })
