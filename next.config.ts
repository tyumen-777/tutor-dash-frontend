import type { NextConfig } from 'next'

// Защитные заголовки для всех страниц. CSP без script-src: инлайн-скрипты
// Next.js требуют nonce, а здесь нужен только запрет встраивания в чужие
// сайты (clickjacking), плагинов и подмены <base>.
const securityHeaders = [
	{
		key: 'Strict-Transport-Security',
		value: 'max-age=31536000; includeSubDomains'
	},
	{
		key: 'Content-Security-Policy',
		value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
	},
	{ key: 'X-Frame-Options', value: 'DENY' },
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{
		key: 'Permissions-Policy',
		value: 'camera=(), microphone=(), geolocation=(), payment=()'
	}
]

const nextConfig: NextConfig = {
	// Минимальная сборка для Docker-образа (см. Dockerfile)
	output: 'standalone',
	poweredByHeader: false,
	async headers() {
		return [{ source: '/:path*', headers: securityHeaders }]
	}
}

export default nextConfig
