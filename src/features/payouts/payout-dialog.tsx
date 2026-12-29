'use client'

import dayjs from 'dayjs'
import { HandCoins } from 'lucide-react'
import { useState } from 'react'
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
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import { formatMoney } from '@/lib/format-money'
import { schoolNow } from '@/lib/school-time'

import { useCreatePayout, usePayoutReport } from './api/use-payouts'
import {
	UNKNOWN_ERROR_MESSAGE,
	getClosedPeriodMessage,
	getCommonErrorMessage,
	hasMessage,
	isClosedPeriodError,
	parseApiError
} from '@/api/errors'
import type {
	CreatePayoutRequestMethod,
	PayoutReportResponseTeachersItem
} from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { formatPeriod } from '@/features/expenses/expense-filters'
import { paymentMethodOptions } from '@/features/income/payment-options'
import { pluralize } from '@/features/main/format'

function getPeriodError(
	{ from, to }: { from: string; to: string },
	today: string
) {
	if (!from || !to) return 'Укажите обе даты периода'
	if (from > to) return 'Начало периода позже его конца'
	if (to > today) return 'Период не может заканчиваться в будущем'
	return null
}

/**
 * Pays the teacher for every unpaid held lesson of the period. The period
 * starts as the page's one and can be changed here without touching the page.
 * The amount is not editable: the backend sums the lessons' pay.
 */
export function PayoutDialog({
	teacher,
	period: initialPeriod,
	currency,
	open,
	onOpenChange
}: {
	teacher: PayoutReportResponseTeachersItem
	period: { from: string; to: string }
	currency: string | undefined
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const timezone = useSchoolTimezone()
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	const yesterday = dayjs(today).subtract(1, 'day').format('YYYY-MM-DD')
	const [period, setPeriod] = useState(() => ({
		...initialPeriod,
		// «Этот месяц» на странице заканчивается последним числом месяца
		to: initialPeriod.to > today ? today : initialPeriod.to
	}))
	const [paidOn, setPaidOn] = useState(today)
	const [method, setMethod] = useState<CreatePayoutRequestMethod>('TRANSFER')
	const [comment, setComment] = useState('')
	const [dateError, setDateError] = useState<string | null>(null)
	const [formError, setFormError] = useState<string | null>(null)
	const createPayout = useCreatePayout()

	const periodError = getPeriodError(period, today)
	const report = usePayoutReport(
		{ ...period, teacherId: teacher.id },
		{ enabled: !periodError }
	)
	// Во время пересчёта сумма скрыта, чтобы не выплатить по устаревшей
	const isCounting = !periodError && report.isFetching
	const isReady = !periodError && !report.isFetching && report.isSuccess
	// Преподавателя без занятий в периоде и без долга в отчёте нет
	const row = isReady ? report.data.teachers[0] : undefined
	const due = row?.due ?? '0'
	const dueBefore = row?.dueBefore ?? '0'
	const canPay = isReady && Number(due) > 0

	function updatePeriod(next: Partial<typeof period>) {
		setPeriod(current => ({ ...current, ...next }))
		setFormError(null)
	}

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)

		if (!nextOpen) {
			createPayout.reset()
		}
	}

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (apiError.status === 400 && hasMessage(apiError, 'paidOn')) {
			setDateError('Дата не может быть в будущем')
			return
		}
		if (isClosedPeriodError(apiError)) {
			setFormError(getClosedPeriodMessage(apiError))
			return
		}
		if (apiError.status === 409) {
			setFormError(
				'Занятия периода уже выплачены или изменились. Обновите страницу.'
			)
			return
		}

		setFormError(getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)
	}

	function handleSubmit(event: React.FormEvent) {
		event.preventDefault()
		setDateError(null)
		setFormError(null)

		if (!canPay) return

		if (!paidOn) {
			setDateError('Укажите дату')
			return
		}

		createPayout.mutate(
			{
				data: {
					teacherId: teacher.id,
					...period,
					paidOn,
					method,
					comment: comment.trim() || undefined
				}
			},
			{
				onSuccess: expense => {
					toast.success(
						`Выплата ${formatMoney(expense.amount, expense.currency)} внесена в расходы`
					)
					handleOpenChange(false)
				},
				onError: handleError
			}
		)
	}

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className='max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg'>
				<form className='flex flex-col gap-4' onSubmit={handleSubmit}>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								<HandCoins aria-hidden='true' />
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									Выплата · {teacher.fullName}
								</DialogTitle>
								<DialogDescription>
									Оплачиваются все невыплаченные занятия за
									выбранные даты. Выплата появится в расходах
									как зарплата, а занятия будут отмечены
									выплаченными.
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<div className='flex flex-col gap-2'>
						<div className='grid grid-cols-2 gap-4'>
							<Field data-invalid={!!periodError}>
								<FieldLabel htmlFor='payout-from'>
									Занятия с
								</FieldLabel>
								<Input
									id='payout-from'
									type='date'
									value={period.from}
									max={today}
									onChange={event =>
										updatePeriod({
											from: event.target.value
										})
									}
									aria-invalid={!!periodError}
									className='h-10'
								/>
							</Field>
							<Field data-invalid={!!periodError}>
								<FieldLabel htmlFor='payout-to'>
									по (включительно)
								</FieldLabel>
								<Input
									id='payout-to'
									type='date'
									value={period.to}
									max={today}
									onChange={event =>
										updatePeriod({ to: event.target.value })
									}
									aria-invalid={!!periodError}
									className='h-10'
								/>
							</Field>
						</div>
						{periodError ? (
							<FieldError errors={[{ message: periodError }]} />
						) : null}
						<Button
							type='button'
							variant='outline'
							size='sm'
							className='self-start'
							disabled={
								period.from > yesterday ||
								period.to === yesterday
							}
							onClick={() => updatePeriod({ to: yesterday })}
						>
							По вчерашний день
						</Button>
					</div>

					<div
						aria-live='polite'
						className='bg-muted/50 rounded-lg border px-4 py-3'
					>
						<p className='text-muted-foreground text-xs'>
							К выплате
							{periodError
								? null
								: ` · ${formatPeriod(period.from, period.to)}`}
						</p>
						<p className='text-2xl font-semibold tabular-nums'>
							{isReady ? formatMoney(due, currency) : '—'}
						</p>
						<p className='text-muted-foreground mt-1 text-sm'>
							{periodError
								? 'Исправьте даты, чтобы посчитать сумму.'
								: isCounting
									? 'Считаем…'
									: report.isError
										? 'Не удалось посчитать сумму.'
										: canPay
											? pluralize(
													row?.unpaidLessonsCount ??
														0,
													{
														one: 'невыплаченное занятие',
														few: 'невыплаченных занятия',
														many: 'невыплаченных занятий'
													}
												)
											: 'За эти даты платить не за что.'}
						</p>
						{!periodError && !isCounting && report.isError ? (
							<Button
								type='button'
								variant='outline'
								size='sm'
								className='mt-2'
								onClick={() => void report.refetch()}
							>
								Повторить
							</Button>
						) : null}
						{Number(dueBefore) > 0 ? (
							<p className='text-muted-foreground mt-1 text-sm'>
								Ещё {formatMoney(dueBefore, currency)} не
								выплачено за занятия до периода — чтобы включить
								их, выберите более раннюю дату начала.
							</p>
						) : null}
					</div>

					<div className='grid gap-4 sm:grid-cols-2'>
						<Field data-invalid={!!dateError}>
							<FieldLabel htmlFor='payout-paid-on'>
								Дата выплаты
							</FieldLabel>
							<Input
								id='payout-paid-on'
								type='date'
								value={paidOn}
								max={today}
								onChange={event =>
									setPaidOn(event.target.value)
								}
								aria-invalid={!!dateError}
								className='h-10'
							/>
							<FieldError
								errors={
									dateError ? [{ message: dateError }] : []
								}
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor='payout-method'>
								Способ оплаты
							</FieldLabel>
							<Select
								items={paymentMethodOptions}
								value={method}
								onValueChange={value => {
									if (value) setMethod(value)
								}}
							>
								<SelectTrigger
									id='payout-method'
									className='h-10 w-full'
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent alignItemWithTrigger={false}>
									<SelectGroup>
										{paymentMethodOptions.map(option => (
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
						<Field className='sm:col-span-2'>
							<FieldLabel htmlFor='payout-comment'>
								Комментарий
							</FieldLabel>
							<Textarea
								id='payout-comment'
								rows={2}
								maxLength={500}
								placeholder='Необязательно'
								value={comment}
								onChange={event =>
									setComment(event.target.value)
								}
							/>
						</Field>
					</div>

					{formError ? (
						<p role='alert' className='text-destructive text-sm'>
							{formError}
						</p>
					) : null}

					<DialogFooter>
						<Button
							type='button'
							variant='outline'
							onClick={() => handleOpenChange(false)}
						>
							Отмена
						</Button>
						<Button
							type='submit'
							disabled={!canPay || createPayout.isPending}
						>
							{createPayout.isPending
								? 'Сохранение…'
								: canPay
									? `Выплатить ${formatMoney(due, currency)}`
									: 'Выплатить'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
