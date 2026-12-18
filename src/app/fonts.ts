import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'

// Текст интерфейса — Plex Sans: моноширинный кириллический текст читается
// медленно и занимает больше места. Plex Mono остаётся для `font-mono`.
export const ibmPlexSans = IBM_Plex_Sans({
	variable: '--font-ibm-plex-sans',
	subsets: ['cyrillic', 'latin'],
	weight: ['400', '500', '600', '700']
})

export const ibmPlexMono = IBM_Plex_Mono({
	variable: '--font-ibm-plex-mono',
	subsets: ['cyrillic', 'latin'],
	weight: ['400', '500', '600', '700']
})
