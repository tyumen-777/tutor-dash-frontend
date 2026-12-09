'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, MailCheck } from 'lucide-react'
import Link from 'next/link'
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

import { useRequestPasswordReset } from '../api/use-password-reset'

import {
	authCardClassName,
	authInputClassName,
	authLinkClassName,
	authPrimaryButtonClassName
} from './auth-styles'
import { UNKNOWN_ERROR_MESSAGE, parseApiError } from '@/api/errors'

const forgotPasswordSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, 'Введите почту')
		.pipe(z.email('Введите корректную почту'))
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

function getRequestErrorMessage(error: unknown) {
	const apiError = parseApiError(error)

	if (apiError.status === undefined) {
		return 'Не удалось связаться с сервером. Попробуйте позже.'
	}
	if (apiError.status === 429) {
		return 'Слишком много попыток. Подождите минуту и попробуйте снова.'
	}

	return UNKNOWN_ERROR_MESSAGE
}

function BackToLogin() {
	return (
		<p className='mt-6 text-center text-sm leading-6 text-[#5D665B]'>
			Вспомнили пароль?{' '}
			<Link href='/login' className={authLinkClassName}>
				Войти
			</Link>
		</p>
	)
}

export function ForgotPasswordForm() {
	const request = useRequestPasswordReset()
	const form = useForm<ForgotPasswordValues>({
		resolver: zodResolver(forgotPasswordSchema),
		defaultValues: { email: '' }
	})
	const { errors } = form.formState

	function handleValidSubmit(values: ForgotPasswordValues) {
		request.mutate({ data: values })
	}

	if (request.isSuccess) {
		return (
			<>
				<Card className={authCardClassName}>
					<CardHeader className='px-5 sm:px-7'>
						<MailCheck
							className='mb-2 size-8 text-[#3F624B]'
							aria-hidden='true'
						/>
						<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
							Проверьте почту
						</CardTitle>
						<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
							Если для {form.getValues('email')} есть учётная
							запись, мы отправили на неё ссылку для нового
							пароля. Она действует 60 минут. Письма нет —
							проверьте папку «Спам».
						</CardDescription>
					</CardHeader>
				</Card>
				<BackToLogin />
			</>
		)
	}

	return (
		<>
			<Card className={authCardClassName}>
				<CardHeader className='px-5 sm:px-7'>
					<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
						Восстановление пароля
					</CardTitle>
					<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
						Укажите почту, с которой входите. Мы пришлём ссылку,
						чтобы задать новый пароль.
					</CardDescription>
				</CardHeader>

				<CardContent className='px-5 sm:px-7'>
					<form
						className='space-y-5'
						onSubmit={form.handleSubmit(handleValidSubmit)}
						noValidate
					>
						{request.isError && (
							<p
								role='alert'
								className='border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2.5 text-sm'
							>
								{getRequestErrorMessage(request.error)}
							</p>
						)}

						<div className='space-y-2'>
							<label
								className='text-sm leading-none font-medium'
								htmlFor='email'
							>
								Почта
							</label>
							<div className='relative'>
								<Mail
									className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#7E9B88]'
									aria-hidden='true'
								/>
								<input
									{...form.register('email')}
									id='email'
									type='email'
									autoComplete='email'
									placeholder='teacher@example.com'
									aria-invalid={Boolean(errors.email)}
									aria-describedby={
										errors.email ? 'email-error' : undefined
									}
									className={`${authInputClassName} pr-3`}
								/>
							</div>
							{errors.email && (
								<p
									id='email-error'
									className='text-destructive text-sm'
								>
									{errors.email.message}
								</p>
							)}
						</div>

						<Button
							type='submit'
							disabled={request.isPending}
							className={authPrimaryButtonClassName}
						>
							{request.isPending
								? 'Отправляем…'
								: 'Получить ссылку'}
						</Button>
					</form>
				</CardContent>
			</Card>
			<BackToLogin />
		</>
	)
}
