'use client'

import { StatusPage } from '@/components/layout/status-page'
import { Button, buttonVariants } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { authPrimaryButtonClassName } from '@/features/auth/components/auth-styles'

export type ErrorPageProps = {
	error: unknown
	retry: () => void
}

/** По этому коду ошибку сервера можно найти в его логах. */
function getDigest(error: unknown) {
	return error instanceof Error &&
		'digest' in error &&
		typeof error.digest === 'string'
		? error.digest
		: null
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
	const digest = getDigest(error)

	return (
		<StatusPage
			code='500'
			title='Что-то пошло не так'
			description='Не удалось показать страницу. Попробуйте ещё раз, а если не поможет, зайдите чуть позже.'
		>
			<Button
				className={authPrimaryButtonClassName}
				onClick={() => retry()}
			>
				Попробовать снова
			</Button>
			{/* Обычная ссылка: после сбоя приложение загрузится заново,
			    и она работает в global-error, где роутера уже нет */}
			{/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
			<a
				href='/'
				className={cn(
					buttonVariants({ variant: 'outline' }),
					'h-11 w-full rounded-md font-semibold'
				)}
			>
				На главную
			</a>
			{digest ? (
				<p className='text-center text-xs leading-5 text-[#5D665B]'>
					Код ошибки: {digest}
				</p>
			) : null}
		</StatusPage>
	)
}
