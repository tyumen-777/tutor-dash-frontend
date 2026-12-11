'use client'

import { Clock } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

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
	FieldLabel
} from '@/components/ui/field'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'

import { useUpdateOrganization } from './api/use-organization-settings'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type {
	OrganizationSettingsResponse,
	UpdateOrganizationRequest
} from '@/api/generated/models'
import { formatDuration } from '@/features/lessons/lesson-options'

function sameList(a: readonly number[], b: readonly number[]) {
	return (
		a.length === b.length && a.every((value, index) => value === b[index])
	)
}

/**
 * Lesson durations the school offers in the lesson form, and the one
 * preselected there. Lessons already held keep their duration.
 */
export function LessonDurationsCard({
	settings,
	canManage
}: {
	settings: OrganizationSettingsResponse
	canManage: boolean
}) {
	const savedDurations = settings.lessonDurations
	const savedDefault = settings.defaultLessonDuration
	const [durations, setDurations] = useState<number[]>(savedDurations)
	const [defaultDuration, setDefaultDuration] = useState(savedDefault)
	const updateOrganization = useUpdateOrganization()

	const isEmpty = durations.length === 0
	const isDirty =
		!sameList(durations, savedDurations) || defaultDuration !== savedDefault
	const defaultOptions = durations.map(value => ({
		value: String(value),
		label: formatDuration(value)
	}))

	function toggle(value: number, checked: boolean) {
		const next = checked
			? [...durations, value].sort((a, b) => a - b)
			: durations.filter(item => item !== value)

		setDurations(next)

		// Длительность по умолчанию должна оставаться в списке
		if (!next.includes(defaultDuration) && next.length > 0) {
			setDefaultDuration(next.includes(60) ? 60 : next[0])
		}
	}

	function reset() {
		setDurations(savedDurations)
		setDefaultDuration(savedDefault)
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()

		if (isEmpty) return

		const data: UpdateOrganizationRequest = {
			lessonDurations: durations,
			defaultLessonDuration: defaultDuration
		}

		updateOrganization.mutate(
			{ data },
			{
				onSuccess: () => toast.success('Настройки сохранены'),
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
					<Clock className='size-5' aria-hidden='true' />
					Длительность занятий
				</CardTitle>
				<CardDescription>
					Из этих вариантов выбирают длительность при внесении
					занятия. Любое занятие списывает с абонемента одно занятие,
					а преподавателю начисляется пропорционально ставке за час.
				</CardDescription>
			</CardHeader>

			<form onSubmit={handleSubmit} noValidate>
				<CardContent className='grid gap-6'>
					<Field data-invalid={isEmpty}>
						<FieldLabel>Доступные длительности</FieldLabel>
						<div className='flex flex-wrap gap-x-6 gap-y-3'>
							{settings.supportedLessonDurations.map(value => (
								<label
									key={value}
									className='flex items-center gap-2 text-sm font-medium'
								>
									<Checkbox
										checked={durations.includes(value)}
										disabled={!canManage}
										onCheckedChange={checked =>
											toggle(value, checked)
										}
									/>
									{formatDuration(value)}
								</label>
							))}
						</div>
						<FieldDescription>
							Уже внесённые занятия сохраняют свою длительность,
							даже если её отключить.
						</FieldDescription>
						<FieldError
							errors={
								isEmpty
									? [{ message: 'Выберите хотя бы одну' }]
									: []
							}
						/>
					</Field>

					<Field>
						<FieldLabel htmlFor='default-lesson-duration'>
							По умолчанию в форме занятия
						</FieldLabel>
						<Select
							items={defaultOptions}
							disabled={!canManage || isEmpty}
							value={isEmpty ? null : String(defaultDuration)}
							onValueChange={value => {
								if (value) setDefaultDuration(Number(value))
							}}
						>
							<SelectTrigger
								id='default-lesson-duration'
								// Field растягивает детей (*:w-full) — сужаем явно
								className='h-10 w-48!'
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent alignItemWithTrigger={false}>
								<SelectGroup>
									{defaultOptions.map(option => (
										<SelectItem
											key={option.value}
											value={option.value}
										>
											{option.label}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
					</Field>
				</CardContent>

				<CardFooter className='mt-6 flex flex-wrap items-center justify-end gap-2'>
					{canManage ? (
						<>
							<Button
								type='button'
								variant='outline'
								disabled={
									!isDirty || updateOrganization.isPending
								}
								onClick={reset}
							>
								Отменить
							</Button>
							<Button
								type='submit'
								disabled={
									!isDirty ||
									isEmpty ||
									updateOrganization.isPending
								}
							>
								{updateOrganization.isPending
									? 'Сохранение…'
									: 'Сохранить'}
							</Button>
						</>
					) : (
						<p className='text-muted-foreground mr-auto text-sm'>
							Изменять настройки могут владелец и администратор.
						</p>
					)}
				</CardFooter>
			</form>
		</Card>
	)
}
