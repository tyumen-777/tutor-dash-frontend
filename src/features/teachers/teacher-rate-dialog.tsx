'use client'

import { Banknote } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { formatMoney } from '@/lib/format-money'
import { schoolNow } from '@/lib/school-time'

import {
	useSetTeacherRate,
	useTeacherRatePreview
} from './api/use-teacher-rates'
import { formatDate, formatHourlyRate } from './format'
import { teacherFormSchema } from './teacher-form-schema'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type {
	TeacherRatePreviewQuery,
	TeacherResponse
} from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { pluralize } from '@/features/main/format'

const PREVIEW_DELAY_MS = 350
// Совпадает с ограничением бэкенда: защита от опечатки в годе
const MIN_DATE = '2000-01-01'

const LESSONS = { one: 'занятие', few: 'занятия', many: 'занятий' }

/**
 * Sets an hourly rate from a date. When held unpaid lessons fall under it, the
 * user has to decide whether to recalculate them: nothing is preselected.
 */
export function TeacherRateDialog({
	teacher,
	open,
	onOpenChange
}: {
	teacher: TeacherResponse
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-lg'>
				{/* Содержимое монтируется при открытии, и форма всегда чистая */}
				{open ? (
					<RateForm
						teacher={teacher}
						onClose={() => onOpenChange(false)}
					/>
				) : null}
			</DialogContent>
		</Dialog>
	)
}

function RateForm({
	teacher,
	onClose
}: {
	teacher: TeacherResponse
	onClose: () => void
}) {
	const timezone = useSchoolTimezone()
	const [rateInput, setRateInput] = useState('')
	const [effectiveFrom, setEffectiveFrom] = useState(() =>
		schoolNow(timezone).format('YYYY-MM-DD')
	)
	const [submitted, setSubmitted] = useState(false)
	const [formError, setFormError] = useState<string | null>(null)
	// Ответ относится к конкретной ставке и дате: после их правки спрашиваем снова
	const [answer, setAnswer] = useState<{
		key: string
		recalculate: boolean
	} | null>(null)
	const setRate = useSetTeacherRate()

	const parsedRate = teacherFormSchema.shape.hourlyRate.safeParse(
		rateInput === '' ? undefined : Number(rateInput)
	)
	const rateError = parsedRate.success
		? null
		: parsedRate.error.issues[0]?.message
	const dateError =
		effectiveFrom >= MIN_DATE ? null : 'Укажите дату начала действия'
	const hourlyRate = parsedRate.success && !dateError ? parsedRate.data : null
	const key = `${hourlyRate}|${effectiveFrom}`

	const [params, setParams] = useState<TeacherRatePreviewQuery | null>(null)

	useEffect(() => {
		const timer = setTimeout(
			() =>
				setParams(
					hourlyRate === null ? null : { hourlyRate, effectiveFrom }
				),
			PREVIEW_DELAY_MS
		)

		return () => clearTimeout(timer)
	}, [hourlyRate, effectiveFrom])

	const previewQuery = useTeacherRatePreview(teacher.id, params)
	const isPreviewCurrent =
		params !== null &&
		`${params.hourlyRate}|${params.effectiveFrom}` === key &&
		!previewQuery.isFetching
	const preview = isPreviewCurrent ? previewQuery.data : undefined
	const previewError =
		isPreviewCurrent && previewQuery.error
			? (getCommonErrorMessage(parseApiError(previewQuery.error)) ??
				UNKNOWN_ERROR_MESSAGE)
			: null
	const needsAnswer = !!preview && preview.lessonsCount > 0
	const recalculate = answer?.key === key ? answer.recalculate : undefined

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		// Пока форма была открыта, отметили ещё одно занятие
		if (hasMessage(apiError, 'recalculateLessons is required')) {
			setFormError(
				'Появились проведённые занятия, на которые влияет ставка. Выберите, пересчитать ли их.'
			)
			void previewQuery.refetch()
			return
		}
		if (apiError.status === 404) {
			setFormError('Преподаватель не найден — возможно, его удалили')
			return
		}

		setFormError(getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)
	}

	function handleSubmit(event: React.FormEvent) {
		event.preventDefault()
		setSubmitted(true)
		setFormError(null)

		if (hourlyRate === null || !preview) return
		if (needsAnswer && recalculate === undefined) return

		setRate.mutate(
			{
				id: teacher.id,
				data: {
					hourlyRate,
					effectiveFrom,
					recalculateLessons: needsAnswer ? recalculate : undefined
				}
			},
			{
				onSuccess: () => {
					toast.success(
						`Ставка ${formatHourlyRate(String(hourlyRate))} действует с ${formatDate(effectiveFrom)}`
					)
					onClose()
				},
				onError: handleError
			}
		)
	}

	return (
		<form
			className='flex flex-col gap-4'
			onSubmit={handleSubmit}
			noValidate
		>
			<DialogHeader className='pr-8'>
				<div className='flex items-start gap-3'>
					<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
						<Banknote aria-hidden='true' />
					</div>
					<div className='flex min-w-0 flex-col gap-1'>
						<DialogTitle>Ставка · {teacher.fullName}</DialogTitle>
						<DialogDescription>
							Сейчас {formatHourlyRate(teacher.hourlyRate)}.
							Занятие оплачивается по ставке на его дату, когда бы
							его ни отметили.
						</DialogDescription>
					</div>
				</div>
			</DialogHeader>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field data-invalid={submitted && !!rateError}>
					<FieldLabel htmlFor='teacher-rate'>
						Новая ставка в час, ₽
					</FieldLabel>
					<Input
						id='teacher-rate'
						type='number'
						inputMode='decimal'
						min={0}
						step={0.01}
						value={rateInput}
						onChange={event => setRateInput(event.target.value)}
						aria-invalid={submitted && !!rateError}
						className='h-10'
					/>
					{submitted && rateError ? (
						<FieldError errors={[{ message: rateError }]} />
					) : null}
				</Field>
				<Field data-invalid={submitted && !!dateError}>
					<FieldLabel htmlFor='teacher-rate-from'>
						Действует с
					</FieldLabel>
					<Input
						id='teacher-rate-from'
						type='date'
						min={MIN_DATE}
						value={effectiveFrom}
						onChange={event => setEffectiveFrom(event.target.value)}
						aria-invalid={submitted && !!dateError}
						className='h-10'
					/>
					{submitted && dateError ? (
						<FieldError errors={[{ message: dateError }]} />
					) : null}
				</Field>
			</div>

			{preview && needsAnswer ? (
				<fieldset className='bg-muted/50 rounded-lg border px-4 py-3'>
					<legend className='sr-only'>
						Пересчитать проведённые занятия?
					</legend>
					<p className='text-sm font-medium' aria-hidden='true'>
						Пересчитать проведённые занятия?
					</p>
					<p className='text-muted-foreground mt-1 text-sm'>
						Под новую ставку попадает{' '}
						{pluralize(preview.lessonsCount, LESSONS)} без выплаты.
					</p>
					<div className='mt-3 flex flex-col gap-2'>
						<RecalculateOption
							checked={recalculate === true}
							onSelect={() =>
								setAnswer({ key, recalculate: true })
							}
							title='Пересчитать'
							description={`Начисление изменится: ${formatMoney(preview.payBefore, preview.currency)} → ${formatMoney(preview.payAfter, preview.currency)}`}
						/>
						<RecalculateOption
							checked={recalculate === false}
							onSelect={() =>
								setAnswer({ key, recalculate: false })
							}
							title='Оставить как есть'
							description={`Начисление останется ${formatMoney(preview.payBefore, preview.currency)}, новая ставка — только для ещё не отмеченных занятий`}
						/>
					</div>
					{submitted && recalculate === undefined ? (
						<p
							role='alert'
							className='text-destructive mt-2 text-sm'
						>
							Выберите один из вариантов
						</p>
					) : null}
				</fieldset>
			) : null}

			{preview && preview.paidLessonsCount > 0 ? (
				<p className='text-muted-foreground text-sm'>
					Уже выплачено и не изменится:{' '}
					{pluralize(preview.paidLessonsCount, LESSONS)}.
				</p>
			) : null}

			{(formError ?? previewError) ? (
				<p role='alert' className='text-destructive text-sm'>
					{formError ?? previewError}
				</p>
			) : null}

			<DialogFooter>
				<Button type='button' variant='outline' onClick={onClose}>
					Отмена
				</Button>
				<Button
					type='submit'
					disabled={
						setRate.isPending || (hourlyRate !== null && !preview)
					}
				>
					{setRate.isPending ? 'Сохранение…' : 'Сохранить ставку'}
				</Button>
			</DialogFooter>
		</form>
	)
}

function RecalculateOption({
	checked,
	onSelect,
	title,
	description
}: {
	checked: boolean
	onSelect: () => void
	title: string
	description: string
}) {
	return (
		<label className='bg-background has-checked:border-primary flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2'>
			<input
				type='radio'
				name='recalculate-lessons'
				className='accent-primary mt-1'
				checked={checked}
				onChange={onSelect}
			/>
			<span className='flex min-w-0 flex-col'>
				<span className='text-sm font-medium'>{title}</span>
				<span className='text-muted-foreground text-sm'>
					{description}
				</span>
			</span>
		</label>
	)
}
