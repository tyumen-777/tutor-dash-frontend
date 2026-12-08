/** Up to two initials: «Анна Иванова» → «АИ», «anna@x.ru» → «A». */
export function getInitials(name: string) {
	const letters = name
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map(word => word[0]?.toUpperCase() ?? '')
		.join('')

	return letters || '?'
}

const BROWSERS: [RegExp, string][] = [
	[/YaBrowser\//, 'Яндекс Браузер'],
	[/Edg\//, 'Edge'],
	[/OPR\/|Opera/, 'Opera'],
	[/Firefox\//, 'Firefox'],
	[/Chrome\/|CriOS\//, 'Chrome'],
	[/Safari\//, 'Safari']
]

const SYSTEMS: [RegExp, string][] = [
	[/iPhone/, 'iPhone'],
	[/iPad/, 'iPad'],
	[/Android/, 'Android'],
	[/Mac OS X|Macintosh/, 'macOS'],
	[/Windows/, 'Windows'],
	[/Linux/, 'Linux']
]

/**
 * Short device label from a User-Agent: «Chrome, macOS». Unknown parts are
 * dropped; without a User-Agent the label is generic.
 */
export function describeUserAgent(userAgent: string | null) {
	if (!userAgent) {
		return 'Неизвестное устройство'
	}

	const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1]
	const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1]
	const parts = [browser, system].filter(Boolean)

	return parts.length > 0 ? parts.join(', ') : 'Неизвестное устройство'
}

export function isMobileUserAgent(userAgent: string | null) {
	return Boolean(userAgent && /iPhone|Android|Mobile/.test(userAgent))
}
