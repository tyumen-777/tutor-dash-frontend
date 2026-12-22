'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { Plus, UserRoundPen, UserRoundPlus } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxValue,
	useComboboxAnchor
} from '@/components/ui/combobox'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@/components/ui/dialog'
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet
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

import { useCreateStudent } from './api/use-create-student'
import { useUpdateStudent } from './api/use-update-student'
import {
	type StudentFormValues,
	createStatusOptions,
	editStatusOptions,
	hasEditableStatus,
	studentFormSchema,
	toCreateStudentRequest,
	toStudentFormValues,
	toUpdateStudentRequest
} from './student-form-schema'
import { TIMEZONE_OPTIONS, type TimezoneOption } from './timezones'
import {
	type ApiError,
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type { StudentResponse } from '@/api/generated/models'
import { getOrganizationControllerGetOrganizationQueryKey } from '@/api/generated/organization/organization'
import { getStudyLevelsControllerListStudyLevelsQueryKey } from '@/api/generated/study-levels/study-levels'
import { getTeachersControllerListTeachersQueryKey } from '@/api/generated/teachers/teachers'
import {
	FALLBACK_LESSON_DURATIONS,
	formatDuration,
	getLessonDurationOptions
} from '@/features/lessons/lesson-options'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { useStudyLevels } from '@/features/study-levels/api/use-study-levels'
import { formatStudyLevel } from '@/features/study-levels/format'
import { useTeachers } from '@/features/teachers/api/use-teachers'

type TeacherOption = { value: string; label: string }

const defaultValues: StudentFormValues = {
	firstName: '',
	lastName: '',
	birthDate: '',
	status: 'ACTIVE',
	teacherIds: [],
	levelId: '',
	timezone: '',
	lessonDuration: '',
	phone: '',
	email: '',
	telegram: '',
	note: ''
}

const FORM_FIELDS = Object.keys(defaultValues) as (keyof StudentFormValues)[]

/**
 * Validation errors come as "field: message" strings. Returns the form fields
 * they point to.
 */
function getInvalidFields(error: ApiError) {
	return error.messages
		.map(message => message.split(':')[0]?.trim())
		.filter((field): field is keyof StudentFormValues =>
			FORM_FIELDS.includes(field as keyof StudentFormValues)
		)
}

type StudentFormDialogProps =
	| {
			student?: undefined
			open?: undefined
			onOpenChange?: undefined
			/** Вызывается с созданным учеником после успешного добавления. */
			onCreated?: (student: StudentResponse) => void
	  }
	| {
			student: StudentResponse
			open: boolean
			onOpenChange: (open: boolean) => void
			onCreated?: undefined
	  }

/**
 * Adds a student (with its own trigger button) or, when `student` is passed,
 * edits it in a dialog controlled by the caller.
 */
export function StudentFormDialog({
	student,
	open: controlledOpen,
	onOpenChange,
	onCreated
}: StudentFormDialogProps) {
	const isEdit = !!student
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
	const open = controlledOpen ?? uncontrolledOpen
	const initialValues = useMemo(
		() => (student ? toStudentFormValues(student) : defaultValues),
		[student]
	)
	const form = useForm<StudentFormValues>({
		resolver: zodResolver(studentFormSchema),
		defaultValues: initialValues,
		reValidateMode: 'onChange'
	})
	const queryClient = useQueryClient()
	const createStudent = useCreateStudent()
	const updateStudent = useUpdateStudent()
	const mutation = isEdit ? updateStudent : createStudent
	const teachers = useTeachers('active')
	const studyLevels = useStudyLevels()
	const settings = useOrganizationSettings()
	const [formError, setFormError] = useState<string | null>(null)
	const canEditStatus = !student || hasEditableStatus(student)
	const statusOptions = isEdit ? editStatusOptions : createStatusOptions

	// Форма редактирования заполняется актуальными данными при каждом открытии
	useEffect(() => {
		if (open) form.reset(initialValues)
	}, [open, initialValues, form])

	const levelOptions = useMemo(
		() => [
			{ value: '', label: 'Без уровня' },
			...(studyLevels.data?.items ?? []).map(level => ({
				value: level.id,
				label: formatStudyLevel(level)
			}))
		],
		[studyLevels.data]
	)

	const durationOptions = useMemo(
		() => [
			{
				value: '',
				label: settings.data
					? `По умолчанию школы (${formatDuration(settings.data.defaultLessonDuration)})`
					: 'По умолчанию школы'
			},
			// Длительность ученика остаётся в списке, даже если школа её отключила
			...getLessonDurationOptions(
				settings.data?.lessonDurations ?? FALLBACK_LESSON_DURATIONS,
				student?.lessonDuration
			)
		],
		[settings.data, student?.lessonDuration]
	)

	const teacherAnchor = useComboboxAnchor()
	const teacherOptions = useMemo(() => {
		const options: TeacherOption[] = (teachers.data?.items ?? []).map(
			teacher => ({ value: teacher.id, label: teacher.fullName })
		)

		// Архивный преподаватель остаётся у ученика, пока его не снимут
		for (const current of student?.teachers ?? []) {
			if (!options.some(option => option.value === current.id)) {
				options.push({
					value: current.id,
					label: current.isActive
						? current.fullName
						: `${current.fullName} (в архиве)`
				})
			}
		}

		return options
	}, [teachers.data, student?.teachers])

	function handleOpenChange(nextOpen: boolean) {
		if (onOpenChange) {
			onOpenChange(nextOpen)
		} else {
			setUncontrolledOpen(nextOpen)
		}

		if (!nextOpen) {
			form.reset(initialValues)
			mutation.reset()
			setFormError(null)
		}
	}

	function handleSubmitError(error: unknown) {
		const apiError = parseApiError(error)

		if (isEdit && apiError.status === 404) {
			setFormError('Ученик не найден — возможно, его удалили')
			return
		}

		if (isEdit && apiError.status === 409) {
			setFormError('Статус этого ученика сейчас изменить нельзя')
			return
		}

		if (apiError.status === 400) {
			// Преподавателя архивировали или удалили, пока форма была открыта
			if (
				hasMessage(apiError, 'Teacher not found') ||
				hasMessage(apiError, 'Teacher is archived')
			) {
				// Убираем тех, кого уже нет среди активных; архивных назначенных оставляем
				const available = new Set([
					...(teachers.data?.items ?? [])
						.filter(teacher => teacher.isActive)
						.map(teacher => teacher.id),
					...(student?.teachers ?? []).map(teacher => teacher.id)
				])
				form.setValue(
					'teacherIds',
					form
						.getValues('teacherIds')
						.filter(teacherId => available.has(teacherId))
				)
				form.setError('teacherIds', {
					message:
						'Один из преподавателей больше недоступен, проверьте список'
				})
				void queryClient.invalidateQueries({
					queryKey: getTeachersControllerListTeachersQueryKey()
				})
				return
			}

			// Уровень удалили, пока форма была открыта
			if (hasMessage(apiError, 'Study level not found')) {
				form.setValue('levelId', '')
				form.setError('levelId', {
					message: 'Уровень больше недоступен, выберите другой'
				})
				void queryClient.invalidateQueries({
					queryKey: getStudyLevelsControllerListStudyLevelsQueryKey()
				})
				return
			}

			// Длительность отключили в настройках, пока форма была открыта
			if (hasMessage(apiError, 'Lesson duration')) {
				form.setError('lessonDuration', {
					message: 'Длительность отключена в школе, выберите другую'
				})
				void queryClient.invalidateQueries({
					queryKey: getOrganizationControllerGetOrganizationQueryKey()
				})
				return
			}

			const fields = getInvalidFields(apiError)

			if (fields.length) {
				fields.forEach(field =>
					form.setError(field, { message: 'Некорректное значение' })
				)
				return
			}
		}

		setFormError(
			getCommonErrorMessage(apiError) ??
				(apiError.status === 400
					? 'Проверьте данные формы'
					: UNKNOWN_ERROR_MESSAGE)
		)
	}

	function handleValidSubmit(values: StudentFormValues) {
		const options = {
			onSuccess: () => handleOpenChange(false),
			onError: handleSubmitError
		}

		setFormError(null)

		if (student) {
			updateStudent.mutate(
				{
					id: student.id,
					data: toUpdateStudentRequest(values, student)
				},
				options
			)
		} else {
			createStudent.mutate(
				{ data: toCreateStudentRequest(values) },
				{
					...options,
					onSuccess: created => {
						options.onSuccess()
						onCreated?.(created)
					}
				}
			)
		}
	}

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			{isEdit ? null : (
				<DialogTrigger render={<Button size='lg' />}>
					<Plus data-icon='inline-start' />
					Добавить ученика
				</DialogTrigger>
			)}

			<DialogContent className='flex max-h-[calc(100svh-2rem)] flex-col overflow-hidden sm:max-w-2xl'>
				<form
					className='flex min-h-0 flex-col gap-4'
					onSubmit={form.handleSubmit(handleValidSubmit)}
					noValidate
				>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								{isEdit ? (
									<UserRoundPen aria-hidden='true' />
								) : (
									<UserRoundPlus aria-hidden='true' />
								)}
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{isEdit
										? 'Редактирование ученика'
										: 'Новый ученик'}
								</DialogTitle>
								<DialogDescription>
									{isEdit
										? 'Очистите поле, чтобы удалить значение. Обязательно только имя.'
										: 'Обязательно только имя — остальное можно заполнить позже.'}
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<div className='min-h-0 overflow-y-auto overscroll-contain pr-1'>
						<FieldGroup>
							<FieldSet>
								<FieldLegend>Основные данные</FieldLegend>
								<div className='grid gap-4 sm:grid-cols-2'>
									<Controller
										name='firstName'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Имя
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													placeholder='Анна'
													autoComplete='given-name'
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
										name='lastName'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Фамилия
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													placeholder='Смирнова'
													autoComplete='family-name'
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
										name='birthDate'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Дата рождения
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													type='date'
													min='1900-01-01'
													max={dayjs().format(
														'YYYY-MM-DD'
													)}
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

									{canEditStatus ? (
										<Controller
											name='status'
											control={form.control}
											render={({ field, fieldState }) => (
												<Field
													data-invalid={
														fieldState.invalid
													}
												>
													<FieldLabel
														htmlFor={field.name}
													>
														Статус
													</FieldLabel>
													<Select
														items={statusOptions}
														value={field.value}
														onValueChange={
															field.onChange
														}
													>
														<SelectTrigger
															id={field.name}
															aria-invalid={
																fieldState.invalid
															}
															className='w-full data-[size=default]:h-10'
														>
															<SelectValue placeholder='Выберите статус' />
														</SelectTrigger>
														<SelectContent
															alignItemWithTrigger={
																false
															}
														>
															<SelectGroup>
																{statusOptions.map(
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
													{isEdit &&
													field.value === 'PAUSED' &&
													student?.status !==
														'PAUSED' ? (
														<FieldDescription>
															Будущие занятия
															исчезнут из
															календаря.
															Постоянное
															расписание вернётся
															вместе с учеником,
															разовые занятия
															отменятся.
														</FieldDescription>
													) : null}
													<FieldError
														errors={[
															fieldState.error
														]}
													/>
												</Field>
											)}
										/>
									) : null}
								</div>
							</FieldSet>

							<FieldSet>
								<FieldLegend>Обучение</FieldLegend>
								<div className='grid gap-4 sm:grid-cols-2'>
									<Controller
										name='teacherIds'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Преподаватели
												</FieldLabel>
												<Combobox<TeacherOption, true>
													multiple
													items={teacherOptions}
													value={teacherOptions.filter(
														option =>
															field.value.includes(
																option.value
															)
													)}
													onValueChange={options =>
														field.onChange(
															options.map(
																option =>
																	option.value
															)
														)
													}
													itemToStringLabel={option =>
														option.label
													}
													itemToStringValue={option =>
														option.value
													}
													isItemEqualToValue={(
														item,
														selected
													) =>
														item.value ===
														selected.value
													}
													disabled={
														teachers.isPending
													}
												>
													<ComboboxChips
														ref={teacherAnchor}
														className='min-h-10'
													>
														<ComboboxValue>
															{(
																selected: TeacherOption[]
															) => (
																<>
																	{selected.map(
																		option => (
																			<ComboboxChip
																				key={
																					option.value
																				}
																			>
																				{
																					option.label
																				}
																			</ComboboxChip>
																		)
																	)}
																	<ComboboxChipsInput
																		id={
																			field.name
																		}
																		aria-invalid={
																			fieldState.invalid
																		}
																		placeholder={
																			teachers.isPending
																				? 'Загрузка…'
																				: selected.length
																					? ''
																					: 'Без преподавателя'
																		}
																	/>
																</>
															)}
														</ComboboxValue>
													</ComboboxChips>
													<ComboboxContent
														anchor={teacherAnchor}
													>
														<ComboboxEmpty>
															Ничего не найдено
														</ComboboxEmpty>
														<ComboboxList>
															{(
																option: TeacherOption
															) => (
																<ComboboxItem
																	key={
																		option.value
																	}
																	value={
																		option
																	}
																>
																	{
																		option.label
																	}
																</ComboboxItem>
															)}
														</ComboboxList>
													</ComboboxContent>
												</Combobox>
												<FieldDescription>
													Абонемент общий: занятие с
													любым из них списывает урок
												</FieldDescription>
												<FieldError
													errors={[
														fieldState.error ??
															(teachers.isError
																? {
																		message:
																			'Не удалось загрузить преподавателей'
																	}
																: undefined)
													]}
												/>
											</Field>
										)}
									/>

									<Controller
										name='levelId'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Уровень
												</FieldLabel>
												<Select
													items={levelOptions}
													value={field.value}
													onValueChange={value =>
														field.onChange(
															value ?? ''
														)
													}
													disabled={
														studyLevels.isPending
													}
												>
													<SelectTrigger
														id={field.name}
														aria-invalid={
															fieldState.invalid
														}
														className='w-full data-[size=default]:h-10'
													>
														<SelectValue
															placeholder={
																studyLevels.isPending
																	? 'Загрузка…'
																	: 'Без уровня'
															}
														/>
													</SelectTrigger>
													<SelectContent
														alignItemWithTrigger={
															false
														}
													>
														<SelectGroup>
															{levelOptions.map(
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
												{studyLevels.data &&
												!studyLevels.data.items
													.length ? (
													<FieldDescription>
														Уровни задаются в{' '}
														<Link
															href='/settings/company'
															className='underline'
														>
															Настройки → Компания
														</Link>
													</FieldDescription>
												) : null}
												<FieldError
													errors={[
														fieldState.error ??
															(studyLevels.isError
																? {
																		message:
																			'Не удалось загрузить уровни'
																	}
																: undefined)
													]}
												/>
											</Field>
										)}
									/>

									<Controller
										name='lessonDuration'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Длительность занятия
												</FieldLabel>
												<Select
													items={durationOptions}
													value={field.value}
													onValueChange={value =>
														field.onChange(
															value ?? ''
														)
													}
													disabled={
														settings.isPending
													}
												>
													<SelectTrigger
														id={field.name}
														aria-invalid={
															fieldState.invalid
														}
														className='w-full data-[size=default]:h-10'
													>
														<SelectValue />
													</SelectTrigger>
													<SelectContent
														alignItemWithTrigger={
															false
														}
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
												{isEdit ? (
													<FieldDescription>
														Действует для новых
														занятий. Расписание и
														запланированные занятия
														не изменятся
													</FieldDescription>
												) : null}
												<FieldError
													errors={[fieldState.error]}
												/>
											</Field>
										)}
									/>

									<Controller
										name='timezone'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Часовой пояс
												</FieldLabel>
												<Combobox<TimezoneOption>
													items={TIMEZONE_OPTIONS}
													value={
														TIMEZONE_OPTIONS.find(
															option =>
																option.value ===
																field.value
														) ?? null
													}
													onValueChange={option =>
														field.onChange(
															option?.value ?? ''
														)
													}
													itemToStringValue={option =>
														option.value
													}
												>
													<ComboboxInput
														id={field.name}
														placeholder='Как в организации'
														showClear={
															field.value !== ''
														}
														aria-invalid={
															fieldState.invalid
														}
														className='h-10 w-full'
													/>
													<ComboboxContent>
														<ComboboxEmpty>
															Ничего не найдено
														</ComboboxEmpty>
														<ComboboxList>
															{(
																option: TimezoneOption
															) => (
																<ComboboxItem
																	key={
																		option.value
																	}
																	value={
																		option
																	}
																>
																	{
																		option.label
																	}
																</ComboboxItem>
															)}
														</ComboboxList>
													</ComboboxContent>
												</Combobox>
												<FieldError
													errors={[fieldState.error]}
												/>
											</Field>
										)}
									/>
								</div>
							</FieldSet>

							<FieldSet>
								<FieldLegend>Контакты</FieldLegend>
								<div className='grid gap-4 sm:grid-cols-2'>
									<Controller
										name='phone'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Телефон
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													type='tel'
													placeholder='+7 912 345-67-89'
													autoComplete='tel'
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
										name='email'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Email
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													type='email'
													placeholder='student@example.com'
													autoComplete='email'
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
										name='telegram'
										control={form.control}
										render={({ field, fieldState }) => (
											<Field
												data-invalid={
													fieldState.invalid
												}
											>
												<FieldLabel
													htmlFor={field.name}
												>
													Telegram
												</FieldLabel>
												<Input
													{...field}
													id={field.name}
													placeholder='@username'
													autoComplete='off'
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
								</div>
							</FieldSet>

							<Controller
								name='note'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor={field.name}>
											Заметка
										</FieldLabel>
										<Textarea
											{...field}
											id={field.name}
											placeholder='Готовится к ОГЭ по математике'
											maxLength={2000}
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
									: 'Добавить ученика'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
