// Нужен только для разбора относительных путей
const BASE_URL = 'http://localhost'

/**
 * Returns a safe in-app path to redirect to after login. Rejects absolute and
 * protocol-relative URLs so the `from` parameter can't be used as an open
 * redirect.
 */
export function getSafeRedirectPath(from: string | string[] | undefined) {
	if (typeof from !== 'string') {
		return '/'
	}

	if (!from.startsWith('/') || !URL.canParse(from, BASE_URL)) {
		return '/'
	}

	// Разбираем так же, как браузер: он выбрасывает табы и переводы строк,
	// и «/<таб>/evil.com» становится «//evil.com»
	const url = new URL(from, BASE_URL)
	const path = `${url.pathname}${url.search}${url.hash}`

	// «/.//evil.com» остаётся на нашем origin, но путь начинается с «//»
	if (url.origin !== BASE_URL || path.startsWith('//')) {
		return '/'
	}

	return path
}
