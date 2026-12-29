'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Wallet } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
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
	FieldDescription,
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
import { schoolNow, toSchoolTime } from '@/lib/school-time'

import { useCreatePayment, useUpdatePayment } from './api/use-payment-mutations'
import { usePayments } from './api/use-payments'
import { NumberInput } from './number-input'
import {
	type PaymentFormValues,
	createPaymentFormSchema,
	getCreateDefaultValues,
	getEditDefaultValues,
	isInClosedMonth,
	toCreatePaymentRequest,
	toUpdatePaymentRequest
} from './payment-form-schema'
import {
	PAYMENT_HAS_REFUNDS_MESSAGE,
	formatLessons,
	getLessonPrice,
	paymentMethodOptions
} from './payment-options'
import {
	UNKNOWN_ERROR_MESSAGE,
	getClosedPeriodMessage,
	getCommonErrorMessage,
	hasMessage,
	isClosedPeriodError,
	parseApiError
} from '@/api/errors'
import type { PaymentResponse, StudentResponse } from '@/api/generated/models'
import {
	useStudentsControllerGetStudent,
	useStudentsControllerGetStudentBalance
} from '@/api/generated/students/students'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import {
	FALLBACK_LESSON_DURATIONS,
	getLessonDurationOptions
} from '@/features/lessons/lesson-options'
import { usePeriodLocks } from '@/features/period-locks/api/use-period-locks'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { getStudentFullName } from '@/features/students/format'
import { StudentCombobox } from '@/features/students/student-combobox'
import { formatDate } from '@/features/teachers/format'

/**
 * Creates a payment (with an optional fixed student, e.g. from the student
 * profile) or edits an existing one when `payment` is passed.
 */
// Значение Select для «длительность не указана»
const NO_DURATION = 'none'

// Поля, которые заполняются условиями последней оплаты ученика
const AUTOFILLED_FIELDS = [
	'amount',
	'lessonsCount',
	'method',
	'lessonDuration'
] as const

type AutofilledValues = Partial<
	Pick<PaymentFormValues, (typeof AUTOFILLED_FIELDS)[number]>
>

export function PaymentFormDialog({
	open,
	onOpenChange,
	payment,
	studentId: fixedStudentId
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	payment?: PaymentResponse
	studentId?: string
}) {
	const isEdit = !!payment
	const timezone = useSchoolTimezone()
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	// Возврат посчитан по цене занятия и дате оплаты: пока он есть, их не меняют
	const hasRefunds = isEdit && payment.refunds.length > 0
	// Месяцы закрывают вручную: дату оплаты из закрытого месяца не меняют.
	// Если список не загрузился, поле открыто — закрытый месяц проверит сервер
	const periodLocks = usePeriodLocks({ enabled: open && isEdit })
	const closedMonths = useMemo(
		() => periodLocks.data?.items.map(lock => lock.month) ?? [],
		[periodLocks.data]
	)
	const monthClosed = isEdit && isInClosedMonth(payment.paidOn, closedMonths)
	const dateLocked =
		hasRefunds || monthClosed || (isEdit && periodLocks.isPending)
	const defaultValues = useMemo(
		() =>
			payment
				? getEditDefaultValues(payment)
				: getCreateDefaultValues(timezone, fixedStudentId),
		[payment, fixedStudentId, timezone]
	)
	const schema = useMemo(
		() =>
			createPaymentFormSchema(
				timezone,
				payment && { paidOn: payment.paidOn, closedMonths }
			),
		[timezone, payment, closedMonths]
	)
	const form = useForm<PaymentFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		reValidateMode: 'onChange'
	})
	const createPayment = useCreatePayment()
	const updatePayment = useUpdatePayment()
	const mutation = isEdit ? updatePayment : createPayment
	const [formError, setFormError] = useState<string | null>(null)
	// Один ключ на все отправки, пока форма открыта: если ответ потерялся,
	// повтор вернёт уже созданную оплату, а не создаст вторую
	const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)

	// Пересобираем форму при каждом открытии: диалог переиспользуется
	// для разных оплат
	useEffect(() => {
		if (open) form.reset(defaultValues)
	}, [open, defaultValues, form])

	// Ученик задан заранее (из профиля) — подгружаем только его имя
	const fixedStudent = useStudentsControllerGetStudent(fixedStudentId ?? '', {
		query: { enabled: !!fixedStudentId && !payment }
	})
	// Выбранный в списке ученик; после сброса формы studentId пуст,
	// и он перестаёт считаться выбранным
	const [pickedStudent, setPickedStudent] = useState<StudentResponse | null>(
		null
	)

	const settings = useOrganizationSettings()
	const savedLessonDuration = payment?.lessonDuration ?? undefined
	const durationOptions = useMemo(
		() => [
			{ value: NO_DURATION, label: 'Не указана' },
			...getLessonDurationOptions(
				settings.data?.lessonDurations ?? FALLBACK_LESSON_DURATIONS,
				savedLessonDuration
			)
		],
		[settings.data?.lessonDurations, savedLessonDuration]
	)
	const [studentId, amount, lessonsCount] = useWatch({
		control: form.control,
		name: ['studentId', 'amount', 'lessonsCount']
	})
	const lessonPrice = getLessonPrice(amount, lessonsCount)

	// Занятия, проведённые в долг, спишутся с нового пакета сегодняшним числом
	const balanceQuery = useStudentsControllerGetStudentBalance(studentId, {
		query: { enabled: open && !isEdit && !!studentId }
	})
	const debts =
		!isEdit && studentId && !balanceQuery.isFetching
			? (balanceQuery.data?.debts ?? [])
			: []
	const settledNow = Math.min(debts.length, Number(lessonsCount) || 0)

	// Цена пакета у каждого ученика своя: подставляем условия последней
	// оплаты, пока пользователь не ввёл свои
	const lastPaymentQuery = usePayments(
		{ studentId, status: 'COMPLETED', limit: 1 },
		{ enabled: open && !isEdit && !!studentId }
	)
	// Пока идёт перезапрос, в кеше могут лежать условия до последнего
	// изменения оплаты — ждём свежие данные
	const lastPayment = lastPaymentQuery.isFetching
		? undefined
		: lastPaymentQuery.data?.items[0]
	const autofilledFor = useRef<string | null>(null)
	const autofilledValues = useRef<AutofilledValues>({})

	useEffect(() => {
		if (!open) {
			autofilledFor.current = null
			autofilledValues.current = {}
			return
		}
		if (!lastPayment || lastPayment.student.id !== studentId) return
		if (autofilledFor.current === studentId) return

		autofilledFor.current = studentId

		const values: AutofilledValues = {}
		if (!form.getFieldState('amount').isDirty) {
			values.amount = Number(lastPayment.amount)
		}
		if (
			!form.getFieldState('lessonsCount').isDirty &&
			lastPayment.lessonsCount
		) {
			values.lessonsCount = lastPayment.lessonsCount
		}
		if (!form.getFieldState('method').isDirty) {
			values.method = lastPayment.method
		}
		if (!form.getFieldState('lessonDuration').isDirty) {
			values.lessonDuration = lastPayment.lessonDuration
		}

		autofilledValues.current = values
		for (const name of AUTOFILLED_FIELDS) {
			const value = values[name]
			if (value !== undefined) form.setValue(name, value)
		}
	}, [open, lastPayment, studentId, form])

	// Подставленные условия относятся к прежнему ученику: у нового оплат может
	// не быть, и тогда заменить их нечем. Введённое вручную не трогаем.
	// Сверяем значения, а не isDirty: после правки любого поля форма считает
	// изменёнными и подставленные
	function handleStudentChange(student: StudentResponse | null) {
		setPickedStudent(student)
		if ((student?.id ?? '') === studentId) return

		const values = autofilledValues.current
		for (const name of AUTOFILLED_FIELDS) {
			if (name in values && form.getValues(name) === values[name]) {
				form.resetField(name)
			}
		}
		autofilledFor.current = null
		autofilledValues.current = {}
	}

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)

		if (!nextOpen) {
			mutation.reset()
			setFormError(null)
			setIdempotencyKey(null)
		}
	}

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (
			apiError.status === 400 &&
			hasMessage(apiError, 'Student not found')
		) {
			form.setError('studentId', { message: 'Ученик больше недоступен' })
			return
		}
		if (apiError.status === 400 && hasMessage(apiError, 'paidOn')) {
			form.setError('paidOn', { message: 'Дата не может быть в будущем' })
			return
		}
		if (apiError.status === 409 && hasMessage(apiError, 'used lessons')) {
			form.setError('lessonsCount', {
				message: 'Нельзя меньше, чем уже списано занятий'
			})
			return
		}
		if (hasMessage(apiError, 'already created')) {
			setFormError(
				'Эта оплата уже сохранена, но с другими данными. Закройте форму и проверьте её в списке оплат.'
			)
			return
		}
		if (
			!isEdit &&
			(apiError.status === undefined || apiError.status >= 500)
		) {
			setFormError(
				'Сервер не ответил, но оплата могла сохраниться. Не закрывайте форму и нажмите «Внести оплату» ещё раз: дубля не будет.'
			)
			return
		}
		if (hasMessage(apiError, 'has refunds')) {
			setFormError(PAYMENT_HAS_REFUNDS_MESSAGE)
			return
		}
		if (isClosedPeriodError(apiError)) {
			setFormError(getClosedPeriodMessage(apiError))
			return
		}
		if (apiError.status === 404 || apiError.status === 409) {
			setFormError(
				'Оплата изменилась или была отменена. Обновите страницу.'
			)
			return
		}

		setFormError(
			getCommonErrorMessage(apiError) ??
				(apiError.status === 400
					? 'Проверьте данные формы'
					: UNKNOWN_ERROR_MESSAGE)
		)
	}

	function handleValidSubmit(values: PaymentFormValues) {
		setFormError(null)

		const onSuccess = (saved: PaymentResponse) => {
			const settled = isEdit ? 0 : saved.debtLessonsSettled
			toast.success(
				isEdit
					? 'Оплата изменена'
					: `Оплата внесена, начислено ${formatLessons(values.lessonsCount)}`,
				settled > 0
					? {
							description: `Списано в счёт долга: ${formatLessons(settled)}`
						}
					: undefined
			)
			handleOpenChange(false)
		}

		if (payment) {
			updatePayment.mutate(
				{ id: payment.id, data: toUpdatePaymentRequest(values) },
				{ onSuccess, onError: handleError }
			)
		} else {
			const key = idempotencyKey ?? crypto.randomUUID()
			setIdempotencyKey(key)
			createPayment.mutate(
				{
					data: toCreatePaymentRequest(values, key)
				},
				{ onSuccess, onError: handleError }
			)
		}
	}

	const studentLocked = isEdit || !!fixedStudentId
	const lockedStudentName = payment
		? getStudentFullName(payment.student)
		: fixedStudent.data
			? getStudentFullName(fixedStudent.data)
			: undefined

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className='flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden sm:max-w-lg'>
				<form
					className='flex min-h-0 flex-col gap-4'
					onSubmit={form.handleSubmit(handleValidSubmit)}
					noValidate
				>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								<Wallet aria-hidden='true' />
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{isEdit
										? 'Изменить оплату'
										: 'Внести оплату'}
								</DialogTitle>
								<DialogDescription>
									{isEdit
										? 'Исправьте сумму, количество занятий или детали оплаты.'
										: 'Укажите сумму и сколько занятий начислить ученику за неё.'}
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<div className='min-h-0 overflow-y-auto overscroll-contain pr-1'>
						<FieldGroup>
							<Controller
								name='studentId'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Ученик
										</FieldLabel>
										{studentLocked ? (
											<Input
												id={field.name}
												value={lockedStudentName ?? '…'}
												disabled
												className='h-10'
											/>
										) : (
											<StudentCombobox
												id={field.name}
												value={
													pickedStudent &&
													pickedStudent.id ===
														field.value
														? pickedStudent
														: null
												}
												onValueChange={student => {
													handleStudentChange(student)
													field.onChange(
														student?.id ?? ''
													)
												}}
												invalid={fieldState.invalid}
											/>
										)}
										{!isEdit && lastPayment ? (
											<FieldDescription>
												Подставлены условия последней
												оплаты от{' '}
												{formatDate(lastPayment.paidOn)}
											</FieldDescription>
										) : null}
										<FieldError
											errors={[fieldState.error]}
										/>
									</Field>
								)}
							/>

							<div className='grid gap-4 sm:grid-cols-2'>
								<Controller
									name='amount'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Сумма, ₽
											</FieldLabel>
											<NumberInput
												id={field.name}
												name={field.name}
												ref={field.ref}
												onBlur={field.onBlur}
												value={field.value}
												onChange={field.onChange}
												inputMode='decimal'
												min={0}
												step='0.01'
												placeholder='12000'
												disabled={hasRefunds}
												aria-invalid={
													fieldState.invalid
												}
											/>
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>

								<Controller
									name='lessonsCount'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Количество занятий
											</FieldLabel>
											<NumberInput
												id={field.name}
												name={field.name}
												ref={field.ref}
												onBlur={field.onBlur}
												value={field.value}
												onChange={field.onChange}
												inputMode='numeric'
												min={1}
												step='1'
												placeholder='8'
												disabled={hasRefunds}
												aria-invalid={
													fieldState.invalid
												}
											/>
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>
							</div>

							{hasRefunds ? (
								<p className='text-muted-foreground -mt-2 text-sm'>
									По оплате оформлен возврат, поэтому сумму,
									количество занятий и дату изменить нельзя.
									Сначала отмените возврат.
								</p>
							) : null}

							<p
								aria-live='polite'
								className='bg-muted -mt-2 rounded-md px-3 py-2 text-sm'
							>
								Цена занятия:{' '}
								<span className='font-semibold tabular-nums'>
									{lessonPrice === null
										? '—'
										: formatMoney(lessonPrice)}
								</span>
							</p>

							<Controller
								name='lessonDuration'
								control={form.control}
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor={field.name}>
											Длительность занятий
										</FieldLabel>
										<Select
											items={durationOptions}
											value={
												field.value === null
													? NO_DURATION
													: String(field.value)
											}
											onValueChange={value =>
												field.onChange(
													!value ||
														value === NO_DURATION
														? null
														: Number(value)
												)
											}
										>
											<SelectTrigger
												id={field.name}
												className='h-10 w-full sm:w-1/2'
											>
												<SelectValue />
											</SelectTrigger>
											<SelectContent
												alignItemWithTrigger={false}
											>
												<SelectGroup>
													{durationOptions.map(
														option => (
															<SelectItem
																key={
																	option.value
																}
																value={
																	option.value
																}
															>
																{option.label}
															</SelectItem>
														)
													)}
												</SelectGroup>
											</SelectContent>
										</Select>
										<FieldDescription>
											Необязательно. Если урок другой
											длительности, форма занятия
											предупредит — списание всё равно
											одно занятие.
										</FieldDescription>
									</Field>
								)}
							/>

							{debts.length > 0 ? (
								<div
									role='status'
									className='-mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm'
								>
									<p className='font-medium'>
										У ученика {formatLessons(debts.length)}{' '}
										в долг
									</p>
									<p className='text-muted-foreground mt-0.5'>
										{debts
											.map(debt =>
												toSchoolTime(
													debt.startsAt,
													timezone
												)
													.locale('ru')
													.format('D MMMM')
											)
											.join(', ')}
									</p>
									<p className='mt-1'>
										{settledNow > 0
											? `С этого пакета сегодняшним числом спишется ${formatLessons(settledNow)}${debts.length > settledNow ? `, в долге останется ${formatLessons(debts.length - settledNow)}` : ''}.`
											: 'Они спишутся с этого пакета сегодняшним числом.'}
									</p>
								</div>
							) : null}

							<div className='grid gap-4 sm:grid-cols-2'>
								<Controller
									name='paidOn'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Дата оплаты
											</FieldLabel>
											<Input
												{...field}
												id={field.name}
												type='date'
												max={today}
												disabled={dateLocked}
												aria-invalid={
													fieldState.invalid
												}
												className='h-10'
											/>
											{monthClosed && !hasRefunds ? (
												<FieldDescription>
													Месяц закрыт — дату изменить
													нельзя
												</FieldDescription>
											) : null}
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>

								<Controller
									name='method'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Способ оплаты
											</FieldLabel>
											<Select
												items={paymentMethodOptions}
												value={field.value ?? null}
												onValueChange={field.onChange}
											>
												<SelectTrigger
													id={field.name}
													aria-invalid={
														fieldState.invalid
													}
													className='h-10 w-full'
												>
													<SelectValue placeholder='Выберите способ' />
												</SelectTrigger>
												<SelectContent
													alignItemWithTrigger={false}
												>
													<SelectGroup>
														{paymentMethodOptions.map(
															option => (
																<SelectItem
																	key={
																		option.value
																	}
																	value={
																		option.value
																	}
																>
																	{
																		option.label
																	}
																</SelectItem>
															)
														)}
													</SelectGroup>
												</SelectContent>
											</Select>
											<FieldError
												errors={[fieldState.error]}
											/>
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
											rows={2}
											placeholder='Необязательно'
											aria-invalid={fieldState.invalid}
										/>
										<FieldError
											errors={[fieldState.error]}
										/>
									</Field>
								)}
							/>
						</FieldGroup>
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
						<Button type='submit' disabled={mutation.isPending}>
							{mutation.isPending
								? 'Сохранение…'
								: isEdit
									? 'Сохранить'
									: 'Внести оплату'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
