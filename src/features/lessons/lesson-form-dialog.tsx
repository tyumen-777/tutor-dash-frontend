'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { GraduationCap, Pencil } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import {
	formatTimezoneCity,
	getBrowserTimezone,
	schoolNow,
	toSchoolTime
} from '@/lib/school-time'
import { cn } from '@/lib/utils'

import {
	useCreateLesson,
	useScheduleLesson,
	useUpdateLesson
} from './api/use-lesson-mutations'
import {
	type LessonFormValues,
	PAST_PLANNED_TIME_MESSAGE,
	TOO_OLD_LESSON_MESSAGE,
	createLessonFormSchema,
	getCreateDefaultValues,
	getDefaultStart,
	getEditDefaultValues,
	getTeacherMinLessonDate,
	toCreateLessonRequest,
	toScheduleLessonRequest,
	toUpdateLessonRequest
} from './lesson-form-schema'
import {
	FALLBACK_DEFAULT_LESSON_DURATION,
	FALLBACK_LESSON_DURATIONS,
	calculateTeacherPay,
	formatDuration,
	getLessonDurationOptions,
	getStudentLessonDuration,
	rateOn
} from './lesson-options'
import {
	FALLBACK_MISSED_PAY_SHARE,
	PAY_ROUNDING_STEP,
	calculateMissedPay,
	formatPayShare
} from './missed-pay'
import {
	UNKNOWN_ERROR_MESSAGE,
	getClosedPeriodMessage,
	getCommonErrorMessage,
	hasMessage,
	isClosedPeriodError,
	parseApiError
} from '@/api/errors'
import type {
	LessonResponse,
	StudentResponse,
	TeacherResponse
} from '@/api/generated/models'
import { useStudentsControllerGetStudentBalance } from '@/api/generated/students/students'
import {
	useCanManageLessons,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import { formatLessons } from '@/features/income/payment-options'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { getStudentFullName } from '@/features/students/format'
import { StudentCombobox } from '@/features/students/student-combobox'
import { useTeachers } from '@/features/teachers/api/use-teachers'
import { VacationNotice } from '@/features/vacations/vacation-notice'

const ATTENDANCE_OPTIONS = [
	{ value: 'ATTENDED', label: 'Проведено' },
	{ value: 'MISSED', label: 'Ученик не пришёл' }
] as const

const STATUS_OPTIONS = [
	...ATTENDANCE_OPTIONS,
	{ value: 'PLANNED', label: 'Запланировано' }
] as const

/**
 * Registers a held lesson: one lesson is deducted from the student and the
 * teacher is credited by their hourly rate. With `lesson` it edits a held
 * lesson instead; the student stays the same and the deduction is untouched.
 *
 * A manager can also plan a future lesson here: nothing is deducted or credited
 * until it is marked. `onShowPlanned` adds a link to it to the success toast.
 *
 * With `ownTeacher` the lesson is registered for that teacher only (a teacher
 * in their cabinet). A teacher-only member edits just topic and homework.
 */
export function LessonFormDialog({
	lesson,
	ownTeacher,
	open,
	onOpenChange,
	onShowPlanned
}: {
	lesson?: LessonResponse
	ownTeacher?: TeacherResponse
	open: boolean
	onOpenChange: (open: boolean) => void
	onShowPlanned?: (lesson: LessonResponse) => void
}) {
	const isEdit = Boolean(lesson)
	const isTeacherOnly = useIsTeacherOnly()
	const canManage = useCanManageLessons()
	// Планирует занятия только менеджер
	const canPlan = !isEdit && canManage
	const statusOptions = canPlan ? STATUS_OPTIONS : ATTENDANCE_OPTIONS
	// У выплаченного занятия меняются только тема и домашнее задание;
	// у преподавателя время и длительность меняет администратор
	const paidOut = Boolean(lesson?.payoutExpenseId)
	const topicOnly = paidOut || (isEdit && isTeacherOnly)
	const timezone = useSchoolTimezone()
	// Преподаватель вносит новое занятие не старше TEACHER_BACKDATE_DAYS дней
	const minDate =
		!isEdit && isTeacherOnly ? getTeacherMinLessonDate(timezone) : undefined
	const schema = useMemo(
		() => createLessonFormSchema(timezone, { minDate, canPlan }),
		[timezone, minDate, canPlan]
	)
	// Длительности задаёт школа в /settings/school
	const settings = useOrganizationSettings()
	const enabledDurations =
		settings.data?.lessonDurations ?? FALLBACK_LESSON_DURATIONS
	const defaultDuration =
		settings.data?.defaultLessonDuration ?? FALLBACK_DEFAULT_LESSON_DURATION
	const getDefaults = useCallback(
		() =>
			lesson
				? getEditDefaultValues(lesson, timezone)
				: {
						...getCreateDefaultValues(
							timezone,
							FALLBACK_DEFAULT_LESSON_DURATION
						),
						teacherId: ownTeacher?.id ?? ''
					},
		[lesson, ownTeacher, timezone]
	)
	const defaultValues = useMemo(() => getDefaults(), [getDefaults])
	const form = useForm<LessonFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		reValidateMode: 'onChange'
	})
	// Читается при рендере: иначе форма не подпишется на это состояние
	const { isSubmitted } = form.formState
	const createLesson = useCreateLesson()
	const updateLesson = useUpdateLesson(lesson?.teacher.id)
	const scheduleLesson = useScheduleLesson()
	const isPending =
		createLesson.isPending ||
		updateLesson.isPending ||
		scheduleLesson.isPending
	const [formError, setFormError] = useState<string | null>(null)

	// Пересобираем форму при каждом открытии, чтобы время было актуальным
	useEffect(() => {
		if (!open) return

		form.reset(getDefaults())
	}, [open, form, getDefaults])

	// Выбранный в списке ученик; после сброса формы studentId пуст,
	// и он перестаёт считаться выбранным
	const [pickedStudent, setPickedStudent] = useState<StudentResponse | null>(
		null
	)

	const teachers = useTeachers('active', !ownTeacher && !isTeacherOnly)
	const teacherOptions = useMemo(() => {
		const options = (
			ownTeacher ? [ownTeacher] : (teachers.data?.items ?? [])
		).map(teacher => ({
			value: teacher.id,
			label: teacher.fullName,
			rateHistory: teacher.rateHistory
		}))

		// Преподаватель занятия может быть в архиве, тогда его нет в списке
		if (
			!lesson ||
			options.some(option => option.value === lesson.teacher.id)
		) {
			return options
		}

		return [
			{
				value: lesson.teacher.id,
				label: lesson.teacher.fullName,
				rateHistory: []
			},
			...options
		]
	}, [teachers.data, lesson, ownTeacher])

	const [studentId, teacherId, durationMin, attendance, date] = useWatch({
		control: form.control,
		name: ['studentId', 'teacherId', 'durationMin', 'attendance', 'date']
	})
	const selectedStudent =
		pickedStudent && pickedStudent.id === studentId ? pickedStudent : null
	// Длительность задаёт карточка ученика; преподаватель её не меняет
	const durationLocked = !isEdit && isTeacherOnly
	const studentDuration = getStudentLessonDuration(
		selectedStudent,
		defaultDuration
	)
	const currentDuration =
		lesson?.durationMin ?? selectedStudent?.lessonDuration
	const durationOptions = useMemo(
		() => getLessonDurationOptions(enabledDurations, currentDuration),
		[enabledDurations, currentDuration]
	)
	const studentTeacherIds = useMemo(
		() =>
			(selectedStudent?.teachers ?? [])
				.filter(teacher => teacher.isActive)
				.map(teacher => teacher.id),
		[selectedStudent]
	)
	// Подставляем, только если у ученика ровно один активный преподаватель
	const studentTeacherId =
		studentTeacherIds.length === 1 ? studentTeacherIds[0] : null
	// Преподаватели ученика — первыми в списке
	const orderedTeacherOptions = useMemo(
		() =>
			studentTeacherIds.length
				? [
						...teacherOptions.filter(option =>
							studentTeacherIds.includes(option.value)
						),
						...teacherOptions.filter(
							option => !studentTeacherIds.includes(option.value)
						)
					]
				: teacherOptions,
		[teacherOptions, studentTeacherIds]
	)
	const selectedTeacher = teacherOptions.find(
		option => option.value === teacherId
	)
	// Ставка на дату занятия. У редактируемого занятия она зафиксирована, пока
	// не сменили преподавателя или дату на ту, где действует другая ставка
	const rateHistory = selectedTeacher?.rateHistory ?? []
	const datedRate = rateOn(rateHistory, date)
	const keepsRate =
		lesson !== undefined &&
		lesson.teacherRate !== null &&
		lesson.teacher.id === teacherId &&
		datedRate?.effectiveFrom ===
			rateOn(
				rateHistory,
				toSchoolTime(lesson.startsAt, timezone).format('YYYY-MM-DD')
			)?.effectiveFrom
	const hourlyRate = keepsRate
		? Number(lesson.teacherRate)
		: datedRate
			? Number(datedRate.hourlyRate)
			: null
	const missed = attendance === 'MISSED'
	const planned = attendance === 'PLANNED'
	// Отмеченный ранее пропуск хранит свою долю; новый — по настройке школы
	const missedPayShare =
		lesson?.attendance === 'MISSED' && lesson.missedPayShare
			? lesson.missedPayShare
			: (settings.data?.missedLessonPayShare ?? FALLBACK_MISSED_PAY_SHARE)
	const teacherPay =
		hourlyRate !== null &&
		durationMin &&
		(!durationLocked || selectedStudent)
			? missed
				? calculateMissedPay(hourlyRate, durationMin, missedPayShare)
				: calculateTeacherPay(hourlyRate, durationMin)
			: null
	// Без оплаченного остатка занятие проводится в долг и спишется со следующей оплаты
	const onCredit =
		!isEdit && selectedStudent != null && selectedStudent.lessonsLeft <= 0

	// Длительность ученика (или школы) подставляется отдельно от сброса формы: настройки
	// могут прийти уже после открытия, и заполненная форма не должна сбрасываться
	useEffect(() => {
		if (!open || isEdit) return
		if (form.getFieldState('durationMin').isDirty) return

		form.setValue('durationMin', studentDuration)
	}, [open, isEdit, studentDuration, form])

	// Длительность урока не совпадает с длительностью абонемента: занятие всё
	// равно спишется одно, поэтому только предупреждаем
	const balance = useStudentsControllerGetStudentBalance(studentId, {
		query: { enabled: open && !isEdit && Boolean(studentId) }
	})
	const packageDuration =
		!isEdit && !isTeacherOnly && selectedStudent
			? balance.data?.nextLessonDuration
			: null
	const durationMismatch =
		packageDuration != null &&
		durationMin != null &&
		packageDuration !== durationMin

	// Подставляем преподавателя ученика, пока его не выбрали вручную. Если
	// у нового ученика подставить некого, прежнего очищаем. isDirty не подходит:
	// после смены ученика форма считает изменённым и подставленное значение
	const autofilledTeacherId = useRef('')

	useEffect(() => {
		if (isEdit || ownTeacher) return

		const next = studentTeacherId ?? ''
		const current = form.getValues('teacherId')
		if (current === next) return
		if (current && current !== autofilledTeacherId.current) return

		autofilledTeacherId.current = next
		form.setValue('teacherId', next, {
			shouldValidate: form.formState.isSubmitted
		})
	}, [isEdit, ownTeacher, studentTeacherId, form])

	function handleStatusChange(next: LessonFormValues['attendance']) {
		const untouched =
			!form.getFieldState('date').isDirty &&
			!form.getFieldState('time').isDirty

		form.setValue('attendance', next, { shouldDirty: true })

		// Прошедший час не подходит будущему занятию и наоборот. Введённые
		// вручную дату и время не трогаем
		if (untouched && planned !== (next === 'PLANNED')) {
			const start = getDefaultStart(timezone, next === 'PLANNED')
			form.setValue('date', start.date)
			form.setValue('time', start.time)
		}
		if (isSubmitted) void form.trigger(['date', 'time'])
	}

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)

		if (!nextOpen) {
			createLesson.reset()
			updateLesson.reset()
			scheduleLesson.reset()
			setFormError(null)
		}
	}

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (isClosedPeriodError(apiError)) {
			setFormError(getClosedPeriodMessage(apiError))
			return
		}
		if (
			apiError.status === 409 &&
			hasMessage(apiError, 'Only held lessons')
		) {
			setFormError('Занятие уже отменено, изменить его нельзя')
			return
		}
		if (
			apiError.status === 409 &&
			hasMessage(apiError, 'no paid lessons')
		) {
			form.setError('studentId', {
				message: 'У ученика нет оплаченных занятий'
			})
			return
		}
		if (
			apiError.status === 409 &&
			hasMessage(apiError, 'already has a lesson')
		) {
			form.setError('time', {
				message: planned
					? 'У преподавателя уже есть занятие в это время'
					: 'В это время уже есть занятие. Если оно запланировано, отметьте его в календаре'
			})
			return
		}
		if (apiError.status === 403 && hasMessage(apiError, 'not assigned')) {
			form.setError('studentId', {
				message: 'Ученик закреплён за другим преподавателем'
			})
			return
		}
		if (planned && hasMessage(apiError, 'in the future')) {
			form.setError('time', { message: PAST_PLANNED_TIME_MESSAGE })
			return
		}
		if (apiError.status === 400 && hasMessage(apiError, 'Student')) {
			form.setError('studentId', { message: 'Ученик больше недоступен' })
			return
		}
		if (apiError.status === 400 && hasMessage(apiError, 'Teacher')) {
			form.setError('teacherId', {
				message: 'Преподаватель больше недоступен'
			})
			return
		}
		if (apiError.status === 400 && hasMessage(apiError, 'too far')) {
			form.setError('date', { message: TOO_OLD_LESSON_MESSAGE })
			return
		}
		if (apiError.status === 400 && hasMessage(apiError, 'startsAt')) {
			form.setError('time', {
				message: 'Занятие не может быть в будущем'
			})
			return
		}

		setFormError(
			getCommonErrorMessage(apiError) ??
				(apiError.status === 400
					? 'Проверьте данные формы'
					: UNKNOWN_ERROR_MESSAGE)
		)
	}

	function handleValidSubmit(values: LessonFormValues) {
		setFormError(null)

		if (lesson) {
			updateLesson.mutate(
				{
					id: lesson.id,
					// Преподаватель отправляет только то, что ему можно менять
					data: isTeacherOnly
						? { topic: values.topic, homework: values.homework }
						: toUpdateLessonRequest(values, timezone)
				},
				{
					onSuccess: updated => {
						toast.success(
							updated.teacherPay &&
								updated.teacherPay !== lesson.teacherPay
								? `Занятие изменено, начисление преподавателю — ${formatMoney(updated.teacherPay, updated.currency)}`
								: 'Занятие изменено'
						)
						handleOpenChange(false)
					},
					onError: handleError
				}
			)
			return
		}

		if (values.attendance === 'PLANNED') {
			scheduleLesson.mutate(
				{ data: toScheduleLessonRequest(values, timezone) },
				{
					onSuccess: saved => {
						toast.success(
							`Занятие запланировано на ${toSchoolTime(saved.startsAt, timezone).format('DD.MM.YYYY HH:mm')}`,
							onShowPlanned && {
								action: {
									label: 'Показать',
									onClick: () => onShowPlanned(saved)
								}
							}
						)
						handleOpenChange(false)
					},
					onError: handleError
				}
			)
			return
		}

		createLesson.mutate(
			{
				data: {
					...toCreateLessonRequest(values, timezone),
					// Для преподавателя длительность определяет сервер
					...(durationLocked && { durationMin: undefined })
				}
			},
			{
				onSuccess: lesson => {
					const title =
						lesson.attendance === 'MISSED'
							? 'Пропуск отмечен'
							: 'Занятие внесено'
					toast.success(
						lesson.teacherPay
							? `${title}, преподавателю начислено ${formatMoney(lesson.teacherPay, lesson.currency)}`
							: title
					)
					handleOpenChange(false)
				},
				onError: handleError
			}
		)
	}

	const today = schoolNow(timezone).format('YYYY-MM-DD')
	// Статус определяет, какие даты допустимы, поэтому при создании он первый
	const statusField = (
		<Controller
			name='attendance'
			control={form.control}
			render={({ field }) => (
				<Field>
					<FieldLabel id='lesson-attendance-label'>
						{canPlan ? 'Статус' : 'Посещение'}
					</FieldLabel>
					<div
						role='radiogroup'
						aria-labelledby='lesson-attendance-label'
						className={cn(
							'bg-muted grid gap-1 rounded-lg p-1',
							canPlan ? 'sm:grid-cols-3' : 'grid-cols-2'
						)}
					>
						{statusOptions.map(option => {
							const checked = field.value === option.value
							return (
								<button
									key={option.value}
									type='button'
									role='radio'
									aria-checked={checked}
									disabled={topicOnly}
									onClick={() =>
										handleStatusChange(option.value)
									}
									className={cn(
										'h-9 rounded-md px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
										!checked
											? 'text-muted-foreground hover:text-foreground'
											: option.value === 'MISSED'
												? 'bg-amber-100 text-amber-900 shadow-sm dark:bg-amber-950 dark:text-amber-300'
												: 'bg-background shadow-sm'
									)}
								>
									{option.label}
								</button>
							)
						})}
					</div>
					{missed ? (
						<FieldDescription>
							Ученик не пришёл без предупреждения: с абонемента
							спишется одно занятие, преподавателю —{' '}
							{formatPayShare(missedPayShare)}.
						</FieldDescription>
					) : null}
				</Field>
			)}
		/>
	)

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
								{isEdit ? (
									<Pencil aria-hidden='true' />
								) : (
									<GraduationCap aria-hidden='true' />
								)}
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{isEdit
										? 'Изменить занятие'
										: 'Добавить занятие'}
								</DialogTitle>
								<DialogDescription>
									{paidOut
										? 'Занятие вошло в выплату преподавателю: можно изменить только тему и домашнее задание. Чтобы изменить остальное, отмените выплату в расходах.'
										: topicOnly
											? 'Можно изменить тему и домашнее задание. Время, длительность и отмену занятия меняет администратор школы.'
											: planned
												? 'Занятие спишется, только когда его отметят проведённым или пропущенным.'
												: isEdit
													? 'Списание у ученика не изменится. Начисление преподавателю пересчитается по длительности и ставке.'
													: 'У ученика спишется одно занятие, а преподавателю начислится оплата по его ставке.'}
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<div className='min-h-0 overflow-y-auto overscroll-contain pr-1'>
						<FieldGroup>
							{canPlan ? statusField : null}

							{lesson ? (
								<Field>
									<FieldLabel htmlFor='lesson-student'>
										Ученик
									</FieldLabel>
									<Input
										id='lesson-student'
										value={
											lesson.student
												? getStudentFullName(
														lesson.student
													)
												: '—'
										}
										readOnly
										disabled
										className='h-10'
									/>
									<FieldDescription>
										{isTeacherOnly
											? 'Ученика может сменить администратор школы'
											: 'Ученика сменить нельзя — отмените занятие и внесите заново'}
									</FieldDescription>
								</Field>
							) : (
								<Controller
									name='studentId'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Ученик
											</FieldLabel>
											<StudentCombobox
												id={field.name}
												value={selectedStudent}
												onValueChange={student => {
													setPickedStudent(student)
													field.onChange(
														student?.id ?? ''
													)
												}}
												invalid={fieldState.invalid}
												renderMeta={student => (
													<span className='text-muted-foreground text-xs tabular-nums'>
														{student.lessonsLeft}{' '}
														ост.
													</span>
												)}
											/>
											{selectedStudent &&
											!fieldState.error ? (
												<FieldDescription
													className={
														onCredit
															? 'text-amber-600 dark:text-amber-500'
															: undefined
													}
												>
													{onCredit
														? `Оплаченных занятий нет — ${planned ? 'после отметки ' : ''}занятие пойдёт в долг${selectedStudent.lessonsLeft < 0 ? ` (уже в долг: ${formatLessons(-selectedStudent.lessonsLeft)})` : ''} и спишется со следующей оплаты`
														: `Осталось ${formatLessons(selectedStudent.lessonsLeft)}`}
												</FieldDescription>
											) : null}
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>
							)}

							<Controller
								name='teacherId'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Преподаватель
										</FieldLabel>
										<Select
											items={orderedTeacherOptions}
											disabled={
												topicOnly || Boolean(ownTeacher)
											}
											value={field.value || null}
											onValueChange={value => {
												autofilledTeacherId.current = ''
												field.onChange(value ?? '')
											}}
										>
											<SelectTrigger
												id={field.name}
												aria-invalid={
													fieldState.invalid
												}
												className='h-10 w-full'
											>
												<SelectValue
													placeholder={
														teachers.isPending
															? 'Загрузка…'
															: 'Выберите преподавателя'
													}
												/>
											</SelectTrigger>
											<SelectContent
												alignItemWithTrigger={false}
											>
												<SelectGroup>
													{orderedTeacherOptions.map(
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
										{hourlyRate !== null ? (
											<FieldDescription>
												Ставка {formatMoney(hourlyRate)}{' '}
												в час
											</FieldDescription>
										) : null}
										<FieldError
											errors={[fieldState.error]}
										/>
									</Field>
								)}
							/>

							<div className='grid gap-4 sm:grid-cols-3'>
								<Controller
									name='date'
									control={form.control}
									// Прошло ли время, зависит и от даты
									rules={{ deps: ['time'] }}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Дата
											</FieldLabel>
											<Input
												{...field}
												id={field.name}
												type='date'
												max={
													planned ? undefined : today
												}
												min={planned ? today : minDate}
												disabled={topicOnly}
												aria-invalid={
													fieldState.invalid
												}
												className='h-10'
											/>
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>

								<Controller
									name='time'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Начало
											</FieldLabel>
											<Input
												{...field}
												id={field.name}
												type='time'
												step={300}
												disabled={topicOnly}
												aria-invalid={
													fieldState.invalid
												}
												className='h-10'
											/>
											<FieldError
												errors={[fieldState.error]}
											/>
										</Field>
									)}
								/>

								<Controller
									name='durationMin'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Длительность
											</FieldLabel>
											<Select
												items={durationOptions}
												disabled={
													topicOnly || durationLocked
												}
												value={
													field.value &&
													(!durationLocked ||
														selectedStudent)
														? String(field.value)
														: null
												}
												onValueChange={value =>
													field.onChange(
														value
															? Number(value)
															: undefined
													)
												}
											>
												<SelectTrigger
													id={field.name}
													aria-invalid={
														fieldState.invalid
													}
													className='h-10 w-full'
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

							{durationLocked ? (
								<p className='text-muted-foreground -mt-2 text-sm'>
									Длительность задаётся в карточке ученика, её
									меняет администратор школы.
								</p>
							) : null}

							{canPlan ? null : statusField}

							{durationMismatch ? (
								<p
									role='status'
									className='-mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
								>
									Абонемент ученика — занятия по{' '}
									{formatDuration(packageDuration)}. Урок на{' '}
									{formatDuration(durationMin)} всё равно
									спишет одно занятие.
								</p>
							) : null}

							{planned ? (
								<VacationNotice
									studentId={studentId}
									date={date}
								/>
							) : null}

							{timezone !== getBrowserTimezone() ? (
								<p className='text-muted-foreground -mt-2 text-sm'>
									Дата и время — по часам школы (
									{formatTimezoneCity(timezone)}, сейчас{' '}
									{schoolNow(timezone).format('HH:mm')}).
								</p>
							) : null}

							{planned ? null : (
								<p
									aria-live='polite'
									className='bg-muted -mt-2 rounded-md px-3 py-2 text-sm'
								>
									{isEdit
										? 'Преподавателю будет начислено:'
										: 'Преподавателю начислится:'}{' '}
									<span className='font-semibold tabular-nums'>
										{teacherPay === null
											? '—'
											: formatMoney(teacherPay)}
									</span>
									{missed ? (
										<span className='text-muted-foreground'>
											{' '}
											· пропуск,{' '}
											{formatPayShare(missedPayShare)},
											округление вверх до{' '}
											{PAY_ROUNDING_STEP} ₽
										</span>
									) : teacherPay !== null &&
									  durationMin !== 60 ? (
										<span className='text-muted-foreground'>
											{' '}
											· ставка / 60 × {durationMin},
											округление вверх до{' '}
											{PAY_ROUNDING_STEP} ₽
										</span>
									) : null}
								</p>
							)}

							<Controller
								name='topic'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Тема
										</FieldLabel>
										<Input
											{...field}
											id={field.name}
											placeholder='Необязательно'
											aria-invalid={fieldState.invalid}
											className='h-10'
										/>
										<FieldError
											errors={[fieldState.error]}
										/>
									</Field>
								)}
							/>

							{planned ? null : (
								<Controller
									name='homework'
									control={form.control}
									render={({ field, fieldState }) => (
										<Field
											data-invalid={fieldState.invalid}
										>
											<FieldLabel htmlFor={field.name}>
												Домашнее задание
											</FieldLabel>
											<Textarea
												{...field}
												id={field.name}
												rows={2}
												placeholder='Необязательно'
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
							)}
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
						<Button type='submit' disabled={isPending}>
							{isPending
								? 'Сохранение…'
								: isEdit
									? 'Сохранить'
									: planned
										? 'Запланировать'
										: 'Добавить занятие'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
