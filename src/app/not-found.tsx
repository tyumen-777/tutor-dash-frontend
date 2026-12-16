import type { Metadata } from 'next'
import Link from 'next/link'

import { StatusPage } from '@/components/layout/status-page'
import { buttonVariants } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { authPrimaryButtonClassName } from '@/features/auth/components/auth-styles'

export const metadata: Metadata = {
	title: 'Страница не найдена — EduDash'
}

export default function NotFound() {
	return (
		<StatusPage
			code='404'
			title='Страница не найдена'
			description='Возможно, в адресе опечатка или страницу удалили.'
		>
			{/* «/» сам отправит на вход или в кабинет преподавателя */}
			<Link
				href='/'
				className={cn(buttonVariants(), authPrimaryButtonClassName)}
			>
				На главную
			</Link>
		</StatusPage>
	)
}
