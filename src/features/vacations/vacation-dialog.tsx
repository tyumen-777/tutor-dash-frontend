'use client'

import { Palmtree } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@/components/ui/dialog'
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { schoolNow, toSchoolTime } from '@/lib/school-time'

import {
	useCreateVacation,
	useUpdateVacation,
	useVacationPreview
} from './api/use-vacations'
import { addDays, formatDay, getVacationErrorMessage } from './vacation-format'
import { parseApiError } from '@/api/errors'
import type { VacationResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { formatLessons } from '@/features/income/payment-options'

const SINGLE_LESSONS_LIMIT = 5

/**
 * Adds or changes a vacation of the school or, with `student`, of one
 * student. Mount it only while open.
 */
export function VacationDialog({
	student,
	vacation,
	initialFrom = '',
	onClose
}: {
	student?: { id: string; name: string }
	vacation?: VacationResponse
	/** First day suggested for a new vacation. */
	initialFrom?: string
	onClose: () => void
}) {
	const timezone = useSchoolTimezone()
	const [today] = useState(() => schoolNow(timezone).format('YYYY-MM-DD'))
	const [name, setName] = useState(vacation?.name ?? '')
	const [dateFrom, setDateFrom] = useState(vacation?.dateFrom ?? initialFrom)
	// Школа вводит последний день каникул, у ученика спрашивают день выхода
	const [end, setEnd] = useState(
		!vacation ? '' : student ? addDays(vacation.dateTo, 1) : vacation.dateTo
	)
	const [cancelSingle, setCancelSingle] = useState(false)
	const create = useCreateVacation()
	const update = useUpdateVacation()
	const isPending = create.isPending || update.isPending
	const error = create.error ?? update.error

	const dateTo = end && student ? addDays(end, -1) : end
	// Первый день начавшихся каникул уже прошёл, но его можно оставить
	const isStartValid = dateFrom >= today || dateFrom === vacation?.dateFrom
	const isValid = Boolean(
		dateFrom && dateTo && dateFrom <= dateTo && isStartValid
	)
	const days = { dateFrom, dateTo }
	const preview = useVacationPreview(
		isValid ? { ...days, studentId: student?.id } : null
	)
	const affected = isValid ? preview.data : undefined
	const singleLessons = affected?.singleLessons ?? []

	function handleSubmit(event: FormEvent) {
		event.preventDefault()

		if (!isValid) return

		const data = {
			...days,
			name: name.trim() || null,
			cancelSingleLessons: cancelSingle && singleLessons.length > 0
		}
		const onSuccess = () => {
			toast.success(vacation ? 'Каникулы изменены' : 'Каникулы добавлены')
			onClose()
		}

		if (vacation) {
			update.mutate({ id: vacation.id, data }, { onSuccess })
		} else {
			create.mutate(
				{ data: { ...data, studentId: student?.id } },
				{ onSuccess }
			)
		}
	}

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='sm:max-w-md'>
				<form
					className='flex min-h-0 flex-col gap-4'
					onSubmit={handleSubmit}
					noValidate
				>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								<Palmtree aria-hidden='true' />
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{vacation
										? 'Изменить каникулы'
										: student
											? 'Каникулы ученика'
											: 'Каникулы школы'}
								</DialogTitle>
								<DialogDescription>
									{student ? `${student.name}. ` : ''}
									Занятия по расписанию исчезнут из календаря
									на эти дни, а потом продолжатся сами.
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<FieldGroup>
						{student ? null : (
							<Field>
								<FieldLabel htmlFor='vacation-name'>
									Название
								</FieldLabel>
								<Input
									id='vacation-name'
									value={name}
									maxLength={100}
									placeholder='Новогодние каникулы'
									className='h-10'
									onChange={event =>
										setName(event.target.value)
									}
								/>
							</Field>
						)}

						<div className='grid gap-4 sm:grid-cols-2'>
							<Field>
								<FieldLabel htmlFor='vacation-from'>
									Первый день каникул
								</FieldLabel>
								<Input
									id='vacation-from'
									type='date'
									min={today}
									value={dateFrom}
									className='h-10'
									onChange={event =>
										setDateFrom(event.target.value)
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor='vacation-end'>
									{student
										? 'Выходит на занятия'
										: 'Последний день каникул'}
								</FieldLabel>
								<Input
									id='vacation-end'
									type='date'
									min={
										dateFrom && student
											? addDays(dateFrom, 1)
											: dateFrom || today
									}
									value={end}
									className='h-10'
									onChange={event =>
										setEnd(event.target.value)
									}
								/>
							</Field>
						</div>

						{dateFrom && !isStartValid ? (
							<p
								role='alert'
								className='text-destructive text-sm'
							>
								Каникулы не могут начинаться в прошлом.
							</p>
						) : dateFrom && dateTo && dateFrom > dateTo ? (
							<p
								role='alert'
								className='text-destructive text-sm'
							>
								{student
									? 'День выхода должен быть позже первого дня каникул.'
									: 'Последний день не может быть раньше первого.'}
							</p>
						) : null}

						{isValid ? (
							<div
								aria-live='polite'
								className='bg-muted rounded-lg px-3 py-2 text-sm'
							>
								<p>
									{student
										? `Последний день каникул – ${formatDay(dateTo)}.`
										: `Занятия снова с ${formatDay(addDays(dateTo, 1))}.`}
								</p>
								<p className='text-muted-foreground'>
									{preview.isError
										? 'Не удалось посчитать занятия на эти дни.'
										: !affected
											? 'Считаем занятия…'
											: affected.lessonsCount === 0
												? 'Занятий по расписанию на эти дни в календаре нет.'
												: `Из календаря исчезнет ${formatLessons(affected.lessonsCount)}${student ? '' : `, учеников: ${affected.studentsCount}`}.`}
								</p>
							</div>
						) : null}

						{singleLessons.length ? (
							<Field orientation='horizontal'>
								<Checkbox
									id='vacation-single'
									checked={cancelSingle}
									onCheckedChange={setCancelSingle}
								/>
								<FieldContent className='min-w-0'>
									<FieldLabel htmlFor='vacation-single'>
										Отменить и разовые занятия (
										{singleLessons.length})
									</FieldLabel>
									<FieldDescription>
										Их поставили или перенесли вручную.
										После каникул они сами не вернутся.
									</FieldDescription>
									<ul className='mt-1 text-sm'>
										{singleLessons
											.slice(0, SINGLE_LESSONS_LIMIT)
											.map(lesson => (
												<li key={lesson.id}>
													{toSchoolTime(
														lesson.startsAt,
														timezone
													).format('DD.MM HH:mm')}
													{' · '}
													{student
														? lesson.teacherName
														: (lesson.studentName ??
															'Без ученика')}
												</li>
											))}
										{singleLessons.length >
										SINGLE_LESSONS_LIMIT ? (
											<li>
												и ещё{' '}
												{singleLessons.length -
													SINGLE_LESSONS_LIMIT}
											</li>
										) : null}
									</ul>
								</FieldContent>
							</Field>
						) : null}
					</FieldGroup>

					{error ? (
						<p role='alert' className='text-destructive text-sm'>
							{getVacationErrorMessage(parseApiError(error))}
						</p>
					) : null}

					<DialogFooter>
						<Button
							type='button'
							variant='outline'
							onClick={onClose}
						>
							Отмена
						</Button>
						<Button type='submit' disabled={isPending || !isValid}>
							{isPending ? 'Сохранение…' : 'Сохранить'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
