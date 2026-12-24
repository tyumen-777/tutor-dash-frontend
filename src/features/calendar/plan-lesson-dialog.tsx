'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import dayjs from 'dayjs'
import { CalendarClock } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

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

import {
	formatTimezoneCity,
	fromSchoolTime,
	getBrowserTimezone,
	schoolNow,
	toSchoolTime
} from '@/lib/school-time'

import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type { LessonResponse, StudentResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { formatLessons } from '@/features/income/payment-options'
import {
	useRescheduleLesson,
	useScheduleLesson
} from '@/features/lessons/api/use-lesson-mutations'
import {
	FALLBACK_DEFAULT_LESSON_DURATION,
	FALLBACK_LESSON_DURATIONS,
	getLessonDurationOptions,
	getStudentLessonDuration
} from '@/features/lessons/lesson-options'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { getStudentFullName } from '@/features/students/format'
import { StudentCombobox } from '@/features/students/student-combobox'
import { useTeachers } from '@/features/teachers/api/use-teachers'
import { useVacations } from '@/features/vacations/api/use-vacations'
import {
	findVacation,
	formatVacationDays,
	getVacationName
} from '@/features/vacations/vacation-format'

const PAST_TIME_MESSAGE = 'Это время уже прошло'

function createSchema(timezone: string) {
	return z
		.object({
			studentId: z.string().min(1, 'Выберите ученика'),
			teacherId: z.string().min(1, 'Выберите преподавателя'),
			date: z
				.string()
				.min(1, 'Укажите дату')
				.refine(
					value => dayjs(value).isValid(),
					'Введите корректную дату'
				),
			time: z.string().regex(/^\d{2}:\d{2}$/, 'Укажите время'),
			// null — длительность школы по умолчанию
			durationMin: z.number().int().positive().nullable()
		})
		.refine(
			values =>
				fromSchoolTime(values.date, values.time, timezone).isAfter(
					dayjs()
				),
			{ message: PAST_TIME_MESSAGE, path: ['time'] }
		)
}

type PlanFormValues = z.infer<ReturnType<typeof createSchema>>

// Преподаватель ученика подставляется, только если он один
function getOnlyTeacherId(student?: StudentResponse | null) {
	const active = (student?.teachers ?? []).filter(item => item.isActive)

	return active.length === 1 ? active[0].id : ''
}

export type LessonSlot = { date?: string; time?: string; teacherId?: string }

/**
 * Plans a lesson, or with `lesson` moves a planned one to another time. With
 * `initialStudent` the student is preselected. Mount it only while open: the
 * form takes its defaults once.
 */
export function PlanLessonDialog({
	lesson,
	slot,
	initialStudent,
	onClose
}: {
	lesson?: LessonResponse
	slot?: LessonSlot
	initialStudent?: StudentResponse
	onClose: (saved?: LessonResponse) => void
}) {
	const timezone = useSchoolTimezone()
	const schema = useMemo(() => createSchema(timezone), [timezone])
	const form = useForm<PlanFormValues>({
		resolver: zodResolver(schema),
		defaultValues: getDefaults()
	})
	const schedule = useScheduleLesson()
	const reschedule = useRescheduleLesson(lesson?.teacher.id ?? '')
	const isPending = schedule.isPending || reschedule.isPending
	const [student, setStudent] = useState<StudentResponse | null>(
		initialStudent ?? null
	)
	const [formError, setFormError] = useState<string | null>(null)

	const [date, studentId] = useWatch({
		control: form.control,
		name: ['date', 'studentId']
	})
	const vacation = findVacation(
		useVacations(studentId || undefined).data?.items ?? [],
		date
	)

	const settings = useOrganizationSettings().data
	// Пока длительность не выбрали вручную — из карточки ученика
	const defaultDuration = getStudentLessonDuration(
		student,
		settings?.defaultLessonDuration ?? FALLBACK_DEFAULT_LESSON_DURATION
	)
	const durationOptions = getLessonDurationOptions(
		settings?.lessonDurations ?? FALLBACK_LESSON_DURATIONS,
		lesson?.durationMin ?? student?.lessonDuration
	)
	const teachers = useTeachers('active')
	const teacherOptions = (teachers.data?.items ?? []).map(teacher => ({
		value: teacher.id,
		label: teacher.fullName
	}))

	function getDefaults(): PlanFormValues {
		// Ближайший целый час: прошедшее время запланировать нельзя
		const next = schoolNow(timezone).add(1, 'hour').startOf('hour')
		const current = lesson ? toSchoolTime(lesson.startsAt, timezone) : null

		return {
			studentId: lesson?.student?.id ?? initialStudent?.id ?? '',
			teacherId:
				lesson?.teacher.id ??
				slot?.teacherId ??
				getOnlyTeacherId(initialStudent),
			date:
				current?.format('YYYY-MM-DD') ??
				slot?.date ??
				next.format('YYYY-MM-DD'),
			time:
				current?.format('HH:mm') ?? slot?.time ?? next.format('HH:mm'),
			durationMin: lesson?.durationMin ?? null
		}
	}

	function handleStudentChange(next: StudentResponse | null) {
		setStudent(next)
		form.setValue('studentId', next?.id ?? '', {
			shouldValidate: form.formState.isSubmitted
		})

		const teacherId = getOnlyTeacherId(next)

		if (teacherId && !form.getValues('teacherId')) {
			form.setValue('teacherId', teacherId, {
				shouldValidate: form.formState.isSubmitted
			})
		}
	}

	function handleError(error: unknown) {
		const apiError = parseApiError(error)

		if (hasMessage(apiError, 'already has a lesson')) {
			form.setError('time', {
				message: 'У преподавателя уже есть занятие в это время'
			})
		} else if (hasMessage(apiError, 'in the future')) {
			form.setError('time', { message: PAST_TIME_MESSAGE })
		} else if (hasMessage(apiError, 'no longer planned')) {
			setFormError('Занятие уже отметили, перенесли или отменили.')
		} else if (hasMessage(apiError, 'Student')) {
			form.setError('studentId', { message: 'Ученик больше недоступен' })
		} else if (hasMessage(apiError, 'Teacher')) {
			form.setError('teacherId', {
				message: 'Преподаватель больше недоступен'
			})
		} else {
			setFormError(
				getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE
			)
		}
	}

	function handleValidSubmit(values: PlanFormValues) {
		setFormError(null)

		const data = {
			teacherId: values.teacherId,
			startsAt: fromSchoolTime(
				values.date,
				values.time,
				timezone
			).toISOString(),
			durationMin: values.durationMin ?? defaultDuration
		}
		const handleSuccess = (saved: LessonResponse) => {
			toast.success(
				`Занятие ${lesson ? 'перенесено' : 'запланировано'} на ${toSchoolTime(saved.startsAt, timezone).format('DD.MM.YYYY HH:mm')}`
			)
			onClose(saved)
		}

		if (lesson) {
			reschedule.mutate(
				{ id: lesson.id, data },
				{ onSuccess: handleSuccess, onError: handleError }
			)
		} else {
			schedule.mutate(
				{ data: { ...data, studentId: values.studentId } },
				{ onSuccess: handleSuccess, onError: handleError }
			)
		}
	}

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='sm:max-w-lg'>
				<form
					className='flex min-h-0 flex-col gap-4'
					onSubmit={form.handleSubmit(handleValidSubmit)}
					noValidate
				>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								<CalendarClock aria-hidden='true' />
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{lesson
										? 'Перенести занятие'
										: 'Запланировать занятие'}
								</DialogTitle>
								<DialogDescription>
									{lesson
										? `${lesson.student ? `${getStudentFullName(lesson.student)}, ` : ''}${toSchoolTime(lesson.startsAt, timezone).format('DD.MM.YYYY HH:mm')}. Прежнее время останется в истории.`
										: 'Занятие спишется, только когда его отметят проведённым или пропущенным.'}
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<FieldGroup>
						{lesson ? null : (
							<Controller
								name='studentId'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Ученик
										</FieldLabel>
										<StudentCombobox
											id={field.name}
											value={student}
											onValueChange={handleStudentChange}
											invalid={fieldState.invalid}
										/>
										{student ? (
											<FieldDescription>
												{student.lessonsLeft > 0
													? `Осталось ${formatLessons(student.lessonsLeft)}`
													: 'Оплаченных занятий нет — после отметки занятие пойдёт в долг'}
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
										items={teacherOptions}
										value={field.value || null}
										onValueChange={value =>
											field.onChange(value ?? '')
										}
									>
										<SelectTrigger
											id={field.name}
											aria-invalid={fieldState.invalid}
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
												{teacherOptions.map(option => (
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
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						<div className='grid gap-4 sm:grid-cols-3'>
							<Controller
								name='date'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Дата
										</FieldLabel>
										<Input
											{...field}
											id={field.name}
											type='date'
											min={schoolNow(timezone).format(
												'YYYY-MM-DD'
											)}
											aria-invalid={fieldState.invalid}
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
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Начало
										</FieldLabel>
										<Input
											{...field}
											id={field.name}
											type='time'
											step={300}
											aria-invalid={fieldState.invalid}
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
								render={({ field }) => (
									<Field>
										<FieldLabel htmlFor={field.name}>
											Длительность
										</FieldLabel>
										<Select
											items={durationOptions}
											value={String(
												field.value ?? defaultDuration
											)}
											onValueChange={value =>
												field.onChange(
													value ? Number(value) : null
												)
											}
										>
											<SelectTrigger
												id={field.name}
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
																{option.label}
															</SelectItem>
														)
													)}
												</SelectGroup>
											</SelectContent>
										</Select>
									</Field>
								)}
							/>
						</div>

						{vacation ? (
							<p
								role='status'
								className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100'
							>
								{vacation.studentId
									? 'У ученика каникулы'
									: `${getVacationName(vacation)} (вся школа)`}
								: {formatVacationDays(vacation)}. Занятие всё
								равно можно поставить.
							</p>
						) : null}

						{timezone !== getBrowserTimezone() ? (
							<p className='text-muted-foreground text-sm'>
								Дата и время — по часам школы (
								{formatTimezoneCity(timezone)}, сейчас{' '}
								{schoolNow(timezone).format('HH:mm')}).
							</p>
						) : null}
					</FieldGroup>

					{formError ? (
						<p role='alert' className='text-destructive text-sm'>
							{formError}
						</p>
					) : null}

					<DialogFooter>
						<Button
							type='button'
							variant='outline'
							onClick={() => onClose()}
						>
							Отмена
						</Button>
						<Button type='submit' disabled={isPending}>
							{isPending
								? 'Сохранение…'
								: lesson
									? 'Перенести'
									: 'Запланировать'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
