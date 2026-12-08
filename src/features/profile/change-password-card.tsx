'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { useChangePassword } from './api/use-profile'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import { pluralize } from '@/features/main/format'

const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_LENGTH = 128

const passwordFormSchema = z
	.object({
		currentPassword: z.string().min(1, 'Введите текущий пароль'),
		newPassword: z
			.string()
			.min(PASSWORD_MIN_LENGTH, 'Не короче 8 символов')
			.max(PASSWORD_MAX_LENGTH, 'Не длиннее 128 символов'),
		confirmPassword: z.string(),
		revokeOtherSessions: z.boolean()
	})
	.refine(values => values.newPassword === values.confirmPassword, {
		message: 'Пароли не совпадают',
		path: ['confirmPassword']
	})
	.refine(values => values.newPassword !== values.currentPassword, {
		message: 'Новый пароль совпадает с текущим',
		path: ['newPassword']
	})

type PasswordFormValues = z.infer<typeof passwordFormSchema>

const EMPTY_VALUES: PasswordFormValues = {
	currentPassword: '',
	newPassword: '',
	confirmPassword: '',
	revokeOtherSessions: true
}

const PASSWORD_FIELDS = [
	{
		name: 'currentPassword',
		label: 'Текущий пароль',
		autoComplete: 'current-password'
	},
	{
		name: 'newPassword',
		label: 'Новый пароль',
		autoComplete: 'new-password',
		description: 'Не короче 8 символов.'
	},
	{
		name: 'confirmPassword',
		label: 'Повторите новый пароль',
		autoComplete: 'new-password'
	}
] as const

export function ChangePasswordCard() {
	const changePassword = useChangePassword()
	const form = useForm<PasswordFormValues>({
		resolver: zodResolver(passwordFormSchema),
		defaultValues: EMPTY_VALUES
	})

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (
			apiError.status === 400 &&
			hasMessage(apiError, 'Current password is incorrect')
		) {
			form.setError('currentPassword', {
				message: 'Неверный текущий пароль'
			})
			return
		}

		if (apiError.status === 429) {
			toast.error('Слишком много попыток. Подождите минуту.')
			return
		}

		toast.error(getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)
	}

	function onSubmit(values: PasswordFormValues) {
		changePassword.mutate(
			{
				data: {
					currentPassword: values.currentPassword,
					newPassword: values.newPassword,
					revokeOtherSessions: values.revokeOtherSessions
				}
			},
			{
				onSuccess: ({ revoked }) => {
					form.reset(EMPTY_VALUES)
					toast.success(
						revoked > 0
							? `Пароль изменён. Завершено ${pluralize(revoked, { one: 'сеанс', few: 'сеанса', many: 'сеансов' })} на других устройствах.`
							: 'Пароль изменён'
					)
				},
				onError: handleError
			}
		)
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<KeyRound className='size-5' aria-hidden='true' />
					Смена пароля
				</CardTitle>
				<CardDescription>
					После смены пароля на этом устройстве вход сохранится.
				</CardDescription>
			</CardHeader>

			<form onSubmit={form.handleSubmit(onSubmit)} noValidate>
				<CardContent>
					<FieldGroup>
						{PASSWORD_FIELDS.map(item => (
							<Controller
								key={item.name}
								name={item.name}
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											{item.label}
										</FieldLabel>
										<Input
											{...field}
											id={field.name}
											type='password'
											autoComplete={item.autoComplete}
											aria-invalid={fieldState.invalid}
											className='h-10'
											// Менеджеры паролей дописывают атрибуты
											// (aria-autocomplete) до гидрации
											suppressHydrationWarning
										/>
										{'description' in item ? (
											<FieldDescription>
												{item.description}
											</FieldDescription>
										) : null}
										<FieldError
											errors={[fieldState.error]}
										/>
									</Field>
								)}
							/>
						))}

						<Controller
							name='revokeOtherSessions'
							control={form.control}
							render={({ field }) => (
								<Field>
									<label className='flex items-center gap-2 text-sm font-medium'>
										<Checkbox
											checked={field.value}
											onCheckedChange={checked =>
												field.onChange(checked)
											}
										/>
										Выйти на остальных устройствах
									</label>
									<FieldDescription>
										Рекомендуем, если вы меняете пароль
										из-за того, что его могли узнать.
									</FieldDescription>
								</Field>
							)}
						/>
					</FieldGroup>
				</CardContent>

				<CardFooter className='mt-6 flex justify-end'>
					<Button type='submit' disabled={changePassword.isPending}>
						{changePassword.isPending
							? 'Сохранение…'
							: 'Сменить пароль'}
					</Button>
				</CardFooter>
			</form>
		</Card>
	)
}
