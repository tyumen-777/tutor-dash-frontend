import type { Metadata } from 'next'
import { Toaster } from 'sonner'

import { QueryProvider } from '@/app/providers/query-provider'

import { ibmPlexMono, ibmPlexSans } from './fonts'
import './globals.css'

export const metadata: Metadata = {
	title: 'EduDash',
	description: 'EduDash — учёт занятий, абонементов и оплат языковой школы'
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html
			lang='ru'
			className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
		>
			<body className='flex min-h-full flex-col'>
				<QueryProvider>{children}</QueryProvider>
				<Toaster position='top-right' richColors closeButton />
			</body>
		</html>
	)
}
