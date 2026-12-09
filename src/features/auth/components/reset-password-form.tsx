'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheck, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { useConfirmPasswordReset } from '../api/use-password-reset'

import {
	authCardClassName,
	authInputClassName,
	authLinkClassName,
	authPrimaryButtonClassName
} from './auth-styles'
import { UNKNOWN_ERROR_MESSAGE, parseApiError } from '@/api/errors'

const resetPasswordSchema = z
	.object({
		password: z
			.string()
			.min(8, 'Не короче 8 символов')
			.max(128, 'Не длиннее 128 символов'),
		confirmation: z.string()
	})
	.refine(values => values.password === values.confirmation, {
		message: 'Пароли не совпадают',
		path: ['confirmation']
	})

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

const INVALID_LINK_MESSAGE =
	'Ссылка недействительна: она устарела, уже использована или заменена новой.'

function isInvalidLinkError(error: unknown) {
	return parseApiError(error).status === 400
}

function getConfirmErrorMessage(error: unknown) {
	const apiError = parseApiError(error)

	if (apiError.status === undefined) {
		return 'Не удалось связаться с сервером. Попробуйте позже.'
	}
	if (apiError.status === 429) {
		return 'Слишком много попыток. Подождите минуту и попробуйте снова.'
	}

	return UNKNOWN_ERROR_MESSAGE
}

/**
 * Токен приходит во фрагменте ссылки (#…): браузер не отправляет его на
 * сервер. После чтения убираем его из адресной строки и истории.
 */
function useResetToken() {
	const [token, setToken] = useState<string | null | undefined>(undefined)
	// Эффект в StrictMode выполняется дважды, а хеш к тому времени уже стёрт
	const captured = useRef<string | null>(null)

	useEffect(() => {
		function readToken() {
			const value = window.location.hash.slice(1)

			if (value) {
				captured.current = value
				window.history.replaceState(
					null,
					'',
					window.location.pathname + window.location.search
				)
			}

			setToken(captured.current)
		}

		readToken()
		// Ссылку могли открыть во вкладке, где страница уже открыта
		window.addEventListener('hashchange', readToken)

		return () => window.removeEventListener('hashchange', readToken)
	}, [])

	return token
}

function RequestNewLink({ text }: { text: string }) {
	return (
		<Card className={authCardClassName}>
			<CardHeader className='px-5 sm:px-7'>
				<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
					Ссылка не работает
				</CardTitle>
				<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
					{text}
				</CardDescription>
			</CardHeader>
			<CardContent className='px-5 sm:px-7'>
				<Button
					className={authPrimaryButtonClassName}
					render={<Link href='/forgot-password' />}
					nativeButton={false}
				>
					Запросить новую ссылку
				</Button>
			</CardContent>
		</Card>
	)
}

function PasswordInput({
	id,
	label,
	error,
	visible,
	onToggleVisible,
	...props
}: React.ComponentProps<'input'> & {
	id: string
	label: string
	error?: string
	visible: boolean
	onToggleVisible: () => void
}) {
	return (
		<div className='space-y-2'>
			<label className='text-sm leading-none font-medium' htmlFor={id}>
				{label}
			</label>
			<div className='relative'>
				<LockKeyhole
					className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#7E9B88]'
					aria-hidden='true'
				/>
				<input
					{...props}
					id={id}
					type={visible ? 'text' : 'password'}
					autoComplete='new-password'
					aria-invalid={Boolean(error)}
					aria-describedby={error ? `${id}-error` : undefined}
					className={`${authInputClassName} pr-11`}
				/>
				<button
					type='button'
					onClick={onToggleVisible}
					aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
					aria-pressed={visible}
					aria-controls={id}
					className='absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[#7E9B88] transition-colors hover:bg-[#EEF2EA] hover:text-[#3F624B] focus-visible:ring-3 focus-visible:ring-[#7E9B88]/30 focus-visible:outline-none'
				>
					{visible ? (
						<EyeOff className='size-4' aria-hidden='true' />
					) : (
						<Eye className='size-4' aria-hidden='true' />
					)}
				</button>
			</div>
			{error && (
				<p id={`${id}-error`} className='text-destructive text-sm'>
					{error}
				</p>
			)}
		</div>
	)
}

export function ResetPasswordForm() {
	const token = useResetToken()
	const confirm = useConfirmPasswordReset()
	const [visible, setVisible] = useState(false)
	const form = useForm<ResetPasswordValues>({
		resolver: zodResolver(resetPasswordSchema),
		defaultValues: { password: '', confirmation: '' }
	})
	const { errors } = form.formState

	if (token === undefined) {
		return null
	}

	if (token === null) {
		return (
			<RequestNewLink text='В ссылке нет кода. Откройте её из письма целиком или запросите новую.' />
		)
	}

	if (confirm.isError && isInvalidLinkError(confirm.error)) {
		return <RequestNewLink text={INVALID_LINK_MESSAGE} />
	}

	if (confirm.isSuccess) {
		return (
			<Card className={authCardClassName}>
				<CardHeader className='px-5 sm:px-7'>
					<CircleCheck
						className='mb-2 size-8 text-[#3F624B]'
						aria-hidden='true'
					/>
					<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
						Пароль изменён
					</CardTitle>
					<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
						Мы завершили все сеансы на других устройствах. Войдите с
						новым паролем.
					</CardDescription>
				</CardHeader>
				<CardContent className='px-5 sm:px-7'>
					<Button
						className={authPrimaryButtonClassName}
						render={<Link href='/login' />}
						nativeButton={false}
					>
						Войти
					</Button>
				</CardContent>
			</Card>
		)
	}

	function handleValidSubmit(values: ResetPasswordValues) {
		if (!token) return

		confirm.mutate({ data: { token, password: values.password } })
	}

	return (
		<>
			<Card className={authCardClassName}>
				<CardHeader className='px-5 sm:px-7'>
					<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
						Новый пароль
					</CardTitle>
					<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
						Придумайте пароль не короче 8 символов. После смены все
						сеансы будут завершены.
					</CardDescription>
				</CardHeader>

				<CardContent className='px-5 sm:px-7'>
					<form
						className='space-y-5'
						onSubmit={form.handleSubmit(handleValidSubmit)}
						noValidate
					>
						{confirm.isError && (
							<p
								role='alert'
								className='border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2.5 text-sm'
							>
								{getConfirmErrorMessage(confirm.error)}
							</p>
						)}

						<PasswordInput
							{...form.register('password')}
							id='password'
							label='Новый пароль'
							placeholder='Не короче 8 символов'
							error={errors.password?.message}
							visible={visible}
							onToggleVisible={() => setVisible(value => !value)}
						/>
						<PasswordInput
							{...form.register('confirmation')}
							id='confirmation'
							label='Повторите пароль'
							error={errors.confirmation?.message}
							visible={visible}
							onToggleVisible={() => setVisible(value => !value)}
						/>

						<Button
							type='submit'
							disabled={confirm.isPending}
							className={authPrimaryButtonClassName}
						>
							{confirm.isPending
								? 'Сохраняем…'
								: 'Сохранить пароль'}
						</Button>
					</form>
				</CardContent>
			</Card>
			<p className='mt-6 text-center text-sm leading-6 text-[#5D665B]'>
				<Link href='/login' className={authLinkClassName}>
					Вернуться ко входу
				</Link>
			</p>
		</>
	)
}
