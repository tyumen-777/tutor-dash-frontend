'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { Minus, Plus, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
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
import {
	Field,
	FieldError,
	FieldGroup,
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
import { Textarea } from '@/components/ui/textarea'

import { formatMoney } from '@/lib/format-money'
import { schoolNow } from '@/lib/school-time'

import { useCreateRefund } from './api/use-payment-mutations'
import { usePayments, useStudentBalance } from './api/use-payments'
import { NumberInput } from './number-input'
import { formatLessons, paymentMethodOptions } from './payment-options'
import {
	type RefundFormValues,
	canRefund,
	createRefundFormSchema,
	getLessonsValue,
	getRefundDefaultValues,
	getSuggestedAmount,
	roundMoney,
	toCreateRefundRequest
} from './refund-form-schema'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type { PaymentResponse, StudentResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { formatDate } from '@/features/expenses/format'
import { useLessons } from '@/features/lessons/api/use-lessons'
import { getStudentFullName } from '@/features/students/format'
import { StudentCombobox } from '@/features/students/student-combobox'

/**
 * Refund flow: student → payment → lessons and amount. Steps that are already
 * known (a student page, a payment row) or have a single option are skipped.
 * Mount it only while it is open.
 */
export function RefundDialog({
	student,
	paymentId,
	onClose
}: {
	student?: { id: string; firstName: string; lastName: string | null }
	paymentId?: string
	onClose: () => void
}) {
	const [pickedStudent, setPickedStudent] = useState<StudentResponse | null>(
		null
	)
	const [pickedPaymentId, setPickedPaymentId] = useState(paymentId)
	const current = student ?? pickedStudent
	const { data, isPending, isError } = usePayments(
		{ studentId: current?.id, status: 'COMPLETED', limit: 100 },
		{ enabled: !!current }
	)
	const payments = (data?.items ?? []).filter(canRefund)
	// Занятия списываются со старых пакетов, поэтому остаток обычно
	// в последней оплате — она первая в списке
	const payment =
		payments.find(item => item.id === pickedPaymentId) ?? payments[0]

	return (
		<Dialog open onOpenChange={open => !open && onClose()}>
			<DialogContent className='flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden sm:max-w-lg'>
				<DialogHeader className='pr-8'>
					<div className='flex items-start gap-3'>
						<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
							<Undo2 aria-hidden='true' />
						</div>
						<div className='flex min-w-0 flex-col gap-1'>
							<DialogTitle>Вернуть деньги</DialogTitle>
							<DialogDescription>
								{student
									? `${getStudentFullName(student)}. За оплаченные, но не проведённые занятия.`
									: 'За оплаченные, но не проведённые занятия.'}
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{student ? null : (
					<Field>
						<FieldLabel htmlFor='refund-student'>
							Кому вернуть
						</FieldLabel>
						<StudentCombobox
							id='refund-student'
							includeArchived
							value={pickedStudent}
							onValueChange={next => {
								setPickedStudent(next)
								setPickedPaymentId(undefined)
							}}
							renderMeta={item => (
								<span className='text-muted-foreground text-xs'>
									{item.lessonsLeft > 0
										? `осталось ${item.lessonsLeft}`
										: 'нет остатка'}
								</span>
							)}
						/>
					</Field>
				)}

				{payment ? (
					<RefundForm
						// Другая оплата — другая цена занятия и остаток
						key={payment.id}
						payment={payment}
						payments={payments}
						onPaymentChange={setPickedPaymentId}
						onClose={onClose}
					/>
				) : (
					<>
						{current ? (
							<p className='bg-muted rounded-md px-3 py-2 text-sm'>
								{isPending
									? 'Загрузка оплат…'
									: isError
										? 'Не удалось загрузить оплаты. Закройте окно и попробуйте ещё раз.'
										: 'Возвращать нечего: все оплаченные занятия проведены или деньги за них уже вернули.'}
							</p>
						) : null}
						<DialogFooter>
							<Button
								type='button'
								variant='outline'
								onClick={onClose}
							>
								Закрыть
							</Button>
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	)
}

function RefundForm({
	payment,
	payments,
	onPaymentChange,
	onClose
}: {
	payment: PaymentResponse
	payments: PaymentResponse[]
	onPaymentChange: (id: string) => void
	onClose: () => void
}) {
	const timezone = useSchoolTimezone()
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	const lessonsLeft = payment.lessonsLeft ?? 0
	const form = useForm<RefundFormValues>({
		resolver: zodResolver(createRefundFormSchema(payment, today)),
		defaultValues: getRefundDefaultValues(payment, today),
		reValidateMode: 'onChange'
	})
	const createRefund = useCreateRefund()
	const [formError, setFormError] = useState<string | null>(null)
	// isDirty не подходит: после автоподстановки сумма тоже отличается
	// от начальной и перестала бы пересчитываться
	const amountEdited = useRef(false)
	const [lessonsCount, amount, refundedOn] = useWatch({
		control: form.control,
		name: ['lessonsCount', 'amount', 'refundedOn']
	})
	const money = (value: number) => formatMoney(value, payment.currency)

	const lessons = Number(lessonsCount) || 0
	const value = getLessonsValue(payment, lessons)
	const refundAmount = Number(amount) || 0
	// Плюс — школа удержала часть стоимости, минус — вернула больше
	const difference = roundMoney(value - refundAmount)

	const { data: balance } = useStudentBalance(payment.student.id)
	const { data: planned } = useLessons({
		studentId: payment.student.id,
		status: 'SCHEDULED',
		from: today,
		limit: 1
	})
	const balanceAfter = balance ? balance.lessonsLeft - lessons : null
	// Запланированные занятия, на которые после возврата не хватит остатка
	const unpaidLessons =
		planned && balanceAfter !== null
			? planned.total - Math.max(0, balanceAfter)
			: 0

	function changeLessons(next: number | undefined) {
		form.setValue('lessonsCount', next as number, {
			shouldValidate: form.formState.isSubmitted
		})

		// Сумму, введённую вручную, не перезаписываем
		if (amountEdited.current || !next) return

		form.setValue('amount', getSuggestedAmount(payment, next), {
			shouldValidate: form.formState.isSubmitted
		})
	}

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (hasMessage(apiError, 'refundedOn')) {
			form.setError('refundedOn', {
				message: 'Дата должна быть не раньше оплаты и не в будущем'
			})
			return
		}

		setFormError(
			getCommonErrorMessage(apiError) ??
				(apiError.status === 404 || apiError.status === 409
					? 'Остаток или оплата изменились. Обновите страницу.'
					: apiError.status === 400
						? 'Проверьте данные формы'
						: UNKNOWN_ERROR_MESSAGE)
		)
	}

	function handleValidSubmit(values: RefundFormValues) {
		setFormError(null)
		createRefund.mutate(
			{ id: payment.id, data: toCreateRefundRequest(values) },
			{
				onSuccess: () => {
					toast.success(`Возврат записан: ${money(values.amount)}`, {
						description: `С баланса списано: ${formatLessons(values.lessonsCount)}`
					})
					onClose()
				},
				onError: handleError
			}
		)
	}

	return (
		<form
			className='flex min-h-0 flex-col gap-4'
			onSubmit={form.handleSubmit(handleValidSubmit)}
			noValidate
		>
			<div className='min-h-0 overflow-y-auto overscroll-contain pr-1'>
				<FieldGroup>
					{payments.length > 1 ? (
						<PaymentPicker
							payments={payments}
							selectedId={payment.id}
							onChange={onPaymentChange}
						/>
					) : (
						<p className='text-sm'>
							Оплата от {formatDate(payment.paidOn)}:{' '}
							{formatLessons(payment.lessonsCount ?? 0)} за{' '}
							{money(Number(payment.amount))}
						</p>
					)}

					<div className='grid gap-4 sm:grid-cols-2'>
						<Controller
							name='lessonsCount'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										Занятий из {lessonsLeft} оставшихся
									</FieldLabel>
									<div className='flex gap-2'>
										<Button
											type='button'
											variant='outline'
											className='size-10 shrink-0'
											aria-label='На одно занятие меньше'
											disabled={lessons <= 1}
											onClick={() =>
												changeLessons(lessons - 1)
											}
										>
											<Minus aria-hidden='true' />
										</Button>
										<NumberInput
											id={field.name}
											name={field.name}
											ref={field.ref}
											onBlur={field.onBlur}
											value={field.value}
											onChange={changeLessons}
											inputMode='numeric'
											min={1}
											max={lessonsLeft}
											step='1'
											aria-invalid={fieldState.invalid}
										/>
										<Button
											type='button'
											variant='outline'
											className='size-10 shrink-0'
											aria-label='На одно занятие больше'
											disabled={lessons >= lessonsLeft}
											onClick={() =>
												changeLessons(lessons + 1)
											}
										>
											<Plus aria-hidden='true' />
										</Button>
									</div>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						<Controller
							name='amount'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										Сумма, ₽
									</FieldLabel>
									<NumberInput
										id={field.name}
										name={field.name}
										ref={field.ref}
										onBlur={field.onBlur}
										value={field.value}
										onChange={next => {
											amountEdited.current = true
											field.onChange(next)
										}}
										inputMode='decimal'
										min={0}
										step='0.01'
										aria-invalid={fieldState.invalid}
									/>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>
					</div>

					<div className='grid gap-4 sm:grid-cols-2'>
						<Controller
							name='refundedOn'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										Когда вернули
									</FieldLabel>
									<Input
										{...field}
										id={field.name}
										type='date'
										min={payment.paidOn}
										max={today}
										aria-invalid={fieldState.invalid}
										className='h-10'
									/>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						<Controller
							name='method'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor={field.name}>
										Как вернули
									</FieldLabel>
									<Select
										items={paymentMethodOptions}
										value={field.value}
										onValueChange={field.onChange}
									>
										<SelectTrigger
											id={field.name}
											aria-invalid={fieldState.invalid}
											className='w-full data-[size=default]:h-10'
										>
											<SelectValue />
										</SelectTrigger>
										<SelectContent
											alignItemWithTrigger={false}
										>
											<SelectGroup>
												{paymentMethodOptions.map(
													option => (
														<SelectItem
															key={option.value}
															value={option.value}
														>
															{option.label}
														</SelectItem>
													)
												)}
											</SelectGroup>
										</SelectContent>
									</Select>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>
					</div>

					<Controller
						name='comment'
						control={form.control}
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={field.name}>
									Комментарий
								</FieldLabel>
								<Textarea
									{...field}
									id={field.name}
									rows={1}
									placeholder='Необязательно'
									aria-invalid={fieldState.invalid}
								/>
								<FieldError errors={[fieldState.error]} />
							</Field>
						)}
					/>

					<section
						aria-label='Что изменится'
						aria-live='polite'
						className='bg-muted rounded-md px-3 py-2 text-sm'
					>
						<p className='font-medium'>Что изменится</p>
						<dl className='mt-1 grid gap-1'>
							{balance && balanceAfter !== null ? (
								<SummaryRow label='Остаток ученика'>
									{balance.lessonsLeft} → {balanceAfter}
								</SummaryRow>
							) : null}
							<SummaryRow
								label={`Поступления за ${dayjs(
									refundedOn || today
								)
									.locale('ru')
									.format('MMMM')}`}
							>
								−{money(refundAmount)}
							</SummaryRow>
							{difference && refundAmount ? (
								<SummaryRow
									label={
										difference > 0
											? `Школа удержит из ${money(value)}`
											: `Сверх стоимости занятий (${money(value)})`
									}
								>
									{money(Math.abs(difference))}
								</SummaryRow>
							) : null}
						</dl>
					</section>

					{unpaidLessons > 0 ? (
						<p
							role='status'
							className='rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm'
						>
							В расписании останутся занятия без оплаты:{' '}
							{unpaidLessons}. Если ученик уходит, переведите его
							в архив — будущие занятия отменятся.
						</p>
					) : null}
				</FieldGroup>
			</div>

			{formError ? (
				<p role='alert' className='text-destructive text-sm'>
					{formError}
				</p>
			) : null}

			<DialogFooter className='sm:items-center'>
				<p className='text-muted-foreground text-xs sm:mr-auto sm:max-w-52'>
					EduDash не переводит деньги, а записывает возврат в учёт.
				</p>
				<Button type='button' variant='outline' onClick={onClose}>
					Не возвращать
				</Button>
				<Button type='submit' disabled={createRefund.isPending}>
					{createRefund.isPending
						? 'Сохранение…'
						: refundAmount > 0
							? `Вернуть ${money(refundAmount)}`
							: 'Вернуть деньги'}
				</Button>
			</DialogFooter>
		</form>
	)
}

function SummaryRow({
	label,
	children
}: {
	label: string
	children: React.ReactNode
}) {
	return (
		<div className='flex items-baseline justify-between gap-3'>
			<dt className='text-muted-foreground'>{label}</dt>
			<dd className='shrink-0 font-medium tabular-nums'>{children}</dd>
		</div>
	)
}

function PaymentPicker({
	payments,
	selectedId,
	onChange
}: {
	payments: PaymentResponse[]
	selectedId: string
	onChange: (id: string) => void
}) {
	return (
		<fieldset>
			<legend className='mb-2 text-sm font-medium'>
				За какую оплату вернуть
			</legend>
			<div className='grid gap-2'>
				{payments.map(payment => (
					<label
						key={payment.id}
						className='has-checked:border-primary has-checked:bg-muted has-focus-visible:ring-ring/50 flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm has-focus-visible:ring-3'
					>
						<input
							type='radio'
							name='refund-payment'
							className='accent-primary size-4 shrink-0 outline-none'
							checked={payment.id === selectedId}
							onChange={() => onChange(payment.id)}
						/>
						<span className='min-w-0 flex-1'>
							<span className='block font-medium'>
								{formatDate(payment.paidOn)},{' '}
								{formatMoney(payment.amount, payment.currency)}
							</span>
							<span className='text-muted-foreground block text-xs'>
								Осталось занятий: {payment.lessonsLeft} из{' '}
								{payment.lessonsCount}
							</span>
						</span>
						<span className='shrink-0 tabular-nums'>
							{formatMoney(
								getSuggestedAmount(
									payment,
									payment.lessonsLeft ?? 0
								),
								payment.currency
							)}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	)
}
