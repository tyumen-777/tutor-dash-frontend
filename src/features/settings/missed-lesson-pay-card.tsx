'use client'

import { UserX } from 'lucide-react'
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'

import { formatMoney } from '@/lib/format-money'

import { useUpdateOrganization } from './api/use-organization-settings'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type {
	MissedLessonPayShare,
	OrganizationSettingsResponse
} from '@/api/generated/models'
import {
	MISSED_PAY_PRESETS,
	PAY_ROUNDING_STEP,
	calculateMissedPay,
	shareKey
} from '@/features/lessons/missed-pay'

const CUSTOM = 'custom'
const EXAMPLE_RATE = 1500

const options = [
	...MISSED_PAY_PRESETS,
	{ value: CUSTOM, label: 'Свой процент' }
]

function isPreset(share: MissedLessonPayShare) {
	return MISSED_PAY_PRESETS.some(preset => preset.value === shareKey(share))
}

function parseKey(key: string): MissedLessonPayShare {
	const [numerator, denominator] = key.split('/').map(Number)

	return { numerator, denominator }
}

/**
 * Share of the teacher's rate paid for a lesson the student missed without
 * warning. The student is always charged one lesson.
 */
export function MissedLessonPayCard({
	settings,
	canManage
}: {
	settings: OrganizationSettingsResponse
	canManage: boolean
}) {
	const saved = settings.missedLessonPayShare
	const savedIsPreset = isPreset(saved)
	const [choice, setChoice] = useState(
		savedIsPreset ? shareKey(saved) : CUSTOM
	)
	// Свой процент — дробь со знаменателем 100
	const [percent, setPercent] = useState(
		savedIsPreset
			? ''
			: String(Math.round((saved.numerator / saved.denominator) * 100))
	)
	const updateOrganization = useUpdateOrganization()

	const percentNumber = Number(percent)
	const percentInvalid =
		choice === CUSTOM &&
		(percent.trim() === '' ||
			!Number.isInteger(percentNumber) ||
			percentNumber < 0 ||
			percentNumber > 100)

	const share: MissedLessonPayShare | null =
		choice === CUSTOM
			? percentInvalid
				? null
				: { numerator: percentNumber, denominator: 100 }
			: parseKey(choice)

	const isDirty =
		share !== null &&
		share.numerator * saved.denominator !==
			saved.numerator * share.denominator

	function reset() {
		setChoice(savedIsPreset ? shareKey(saved) : CUSTOM)
		setPercent(
			savedIsPreset
				? ''
				: String(
						Math.round((saved.numerator / saved.denominator) * 100)
					)
		)
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()

		if (!share) return

		updateOrganization.mutate(
			{ data: { missedLessonPayShare: share } },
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
					<UserX className='size-5' aria-hidden='true' />
					Пропущенные занятия
				</CardTitle>
				<CardDescription>
					Если ученик не пришёл без предупреждения, занятие отмечают
					как пропущенное. С абонемента списывается одно занятие, а
					преподавателю начисляется часть ставки с округлением вверх
					до {PAY_ROUNDING_STEP} ₽.
				</CardDescription>
			</CardHeader>

			<form onSubmit={handleSubmit} noValidate>
				<CardContent className='grid gap-6'>
					<Field>
						<FieldLabel htmlFor='missed-lesson-pay'>
							Преподавателю за пропуск
						</FieldLabel>
						<Select
							items={options}
							disabled={!canManage}
							value={choice}
							onValueChange={value => {
								if (!value) return
								setChoice(value)
								if (value === CUSTOM && percent === '') {
									setPercent('67')
								}
							}}
						>
							<SelectTrigger
								id='missed-lesson-pay'
								// Field растягивает детей (*:w-full) — сужаем явно
								className='h-10 w-56!'
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent alignItemWithTrigger={false}>
								<SelectGroup>
									{options.map(option => (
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

					{choice === CUSTOM ? (
						<Field data-invalid={percentInvalid}>
							<FieldLabel htmlFor='missed-lesson-pay-percent'>
								Процент от ставки
							</FieldLabel>
							<div className='flex items-center gap-2'>
								<Input
									id='missed-lesson-pay-percent'
									type='number'
									inputMode='numeric'
									min={0}
									max={100}
									step={1}
									className='h-10 w-28'
									disabled={!canManage}
									value={percent}
									aria-invalid={percentInvalid}
									onChange={event =>
										setPercent(event.target.value)
									}
								/>
								<span className='text-muted-foreground text-sm'>
									%
								</span>
							</div>
							<FieldError
								errors={
									percentInvalid
										? [
												{
													message:
														'Целое число от 0 до 100'
												}
											]
										: []
								}
							/>
						</Field>
					) : null}

					<FieldDescription>
						{share
							? `Например, при ставке ${formatMoney(EXAMPLE_RATE, settings.currency)} в час за пропущенные 60 минут — ${formatMoney(calculateMissedPay(EXAMPLE_RATE, 60, share), settings.currency)}, за 45 минут — ${formatMoney(calculateMissedPay(EXAMPLE_RATE, 45, share), settings.currency)}. `
							: null}
						Уже отмеченные пропуски сохраняют прежнюю долю.
					</FieldDescription>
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
									!isDirty || updateOrganization.isPending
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
