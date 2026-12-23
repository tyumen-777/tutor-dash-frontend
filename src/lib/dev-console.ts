import { isAxiosError } from 'axios'

import { backendAuthControllerLogin } from '@/api/generated/backend-auth/backend-auth'
import type { AuthSessionResponse, LoginRequest } from '@/api/generated/models'
import {
	isTeacherOnly,
	parseOrganizationRoles
} from '@/features/auth/organization-role'
import { getSafeRedirectPath } from '@/features/auth/redirect'

function getPathAfterLogin({ session, organizations }: AuthSessionResponse) {
	const organization = organizations.find(
		item => item.id === session.activeOrganizationId
	)

	if (!organization) return '/select-organization'

	const from =
		window.location.pathname === '/login'
			? new URLSearchParams(window.location.search).get('from')
			: null
	const path = getSafeRedirectPath(from ?? undefined)

	// The home page redirects teachers to `/me` on the server. In dev that
	// redirect can make React throw "cannot have a negative time stamp".
	return path === '/' &&
		isTeacherOnly(parseOrganizationRoles(organization.role))
		? '/me'
		: path
}

/**
 * Signs in from the browser console, also over an existing session:
 * `$d.authUser({ email: '…', password: '…' })`
 */
async function authUser(credentials: LoginRequest) {
	try {
		const response = await backendAuthControllerLogin(credentials)

		// Full reload on purpose: it drops the previous user's query cache.
		window.location.assign(getPathAfterLogin(response))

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
