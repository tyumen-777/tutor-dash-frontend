'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { UserRound } from 'lucide-react'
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { useUpdateProfile } from './api/use-profile'
import { getInitials } from './user-display'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type { ProfileResponse } from '@/api/generated/models'

const nameFormSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, 'Введите имя')
		.max(100, 'Не больше 100 символов')
})

type NameFormValues = z.infer<typeof nameFormSchema>

const registeredFormat = new Intl.DateTimeFormat('ru-RU', {
	day: 'numeric',
	month: 'long',
	year: 'numeric'
})

export function PersonalDataCard({ profile }: { profile: ProfileResponse }) {
	const updateProfile = useUpdateProfile()
	const form = useForm<NameFormValues>({
		resolver: zodResolver(nameFormSchema),
		values: { name: profile.name }
	})
	const { isDirty } = form.formState

	function onSubmit(values: NameFormValues) {
		updateProfile.mutate(
			{ data: { name: values.name.trim() } },
			{
				onSuccess: () => toast.success('Имя сохранено'),
				onError: error =>
					toast.error(
						getCommonErrorMessage(parseApiError(error)) ??
							UNKNOWN_ERROR_MESSAGE
					)
			}
		)
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<UserRound className='size-5' aria-hidden='true' />
					Личные данные
				</CardTitle>
				<CardDescription>
					Имя видят коллеги в списке персонала и истории операций.
				</CardDescription>
			</CardHeader>

			<form onSubmit={form.handleSubmit(onSubmit)}>
				<CardContent className='flex flex-col gap-6'>
					<div className='flex items-center gap-4'>
						<div
							className='flex size-14 shrink-0 items-center justify-center rounded-full bg-[#E4EEE7] text-lg font-semibold text-[#1F5A3D]'
							aria-hidden='true'
						>
							{getInitials(profile.name)}
						</div>
						<div className='min-w-0'>
							<p className='truncate font-medium'>
								{profile.name}
							</p>
							<p className='text-muted-foreground truncate text-sm'>
								В системе с{' '}
								{registeredFormat.format(
									new Date(profile.createdAt)
								)}
							</p>
						</div>
					</div>

					<FieldGroup>
						<Controller
							name='name'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										Имя
									</FieldLabel>
									<Input
										{...field}
										id={field.name}
										autoComplete='name'
										aria-invalid={fieldState.invalid}
										className='h-10'
									/>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						<Field>
							<FieldLabel htmlFor='email'>Email</FieldLabel>
							<Input
								id='email'
								value={profile.email}
								readOnly
								disabled
								className='h-10'
							/>
							<FieldDescription>
								Используется для входа и пока не меняется.
							</FieldDescription>
						</Field>
					</FieldGroup>
				</CardContent>

				<CardFooter className='mt-6 flex justify-end gap-2'>
					<Button
						type='button'
						variant='outline'
						disabled={!isDirty || updateProfile.isPending}
						onClick={() => form.reset({ name: profile.name })}
					>
						Отменить
					</Button>
					<Button
						type='submit'
						disabled={!isDirty || updateProfile.isPending}
					>
						{updateProfile.isPending ? 'Сохранение…' : 'Сохранить'}
					</Button>
				</CardFooter>
			</form>
		</Card>
	)
}
