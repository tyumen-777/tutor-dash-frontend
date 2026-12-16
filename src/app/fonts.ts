import { IBM_Plex_Mono } from 'next/font/google'

export const ibmPlexMono = IBM_Plex_Mono({
	variable: '--font-ibm-plex-mono',
	subsets: ['cyrillic', 'latin'],
	weight: ['400', '500', '600', '700']
})
