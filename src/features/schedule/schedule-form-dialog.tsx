'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarSync } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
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
	getBrowserTimezone,
	schoolNow
} from '@/lib/school-time'
import { cn } from '@/lib/utils'

import {
	useCreateScheduleRules,
	useUpdateScheduleRule
} from './api/use-schedule'
import { WEEKDAYS, getScheduleErrorMessage } from './schedule-format'
import { parseApiError } from '@/api/errors'
import type {
	ScheduleRuleListResponse,
	ScheduleRuleResponse,
	StudentResponse
} from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import {
	FALLBACK_DEFAULT_LESSON_DURATION,
	FALLBACK_LESSON_DURATIONS,
	getLessonDurationOptions,
	getStudentLessonDuration
} from '@/features/lessons/lesson-options'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { getStudentFullName } from '@/features/students/format'
import { useTeachers } from '@/features/teachers/api/use-teachers'

function createSchema(today: string) {
	return z.object({
		teacherId: z.string().min(1, 'Выберите преподавателя'),
		weekdays: z.array(z.number()).min(1, 'Выберите день недели'),
		startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Укажите время'),
		// null — длительность школы по умолчанию
		durationMin: z.number().int().positive().nullable(),
		from: z
			.string()
			.min(1, 'Укажите дату')
			.refine(value => value >= today, 'Дата не может быть в прошлом')
	})
}

type ScheduleFormValues = z.infer<ReturnType<typeof createSchema>>

/**
 * Adds weekly lessons, or with `rule` changes all lessons of that rule from a
 * date. Mount it only while open: the form takes its defaults once.
 */
export function ScheduleFormDialog({
	student,
	rule,
	onClose
}: {
	student: StudentResponse
	rule?: ScheduleRuleResponse
	onClose: () => void
}) {
	const timezone = useSchoolTimezone()
	const [today] = useState(() => schoolNow(timezone).format('YYYY-MM-DD'))
	const schema = useMemo(() => createSchema(today), [today])
	const activeTeachers = student.teachers.filter(item => item.isActive)
	const form = useForm<ScheduleFormValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			// Преподаватель ученика подставляется, только если он один
			teacherId:
				rule?.teacher.id ??
				(activeTeachers.length === 1 ? activeTeachers[0].id : ''),
			weekdays: rule ? [rule.weekday] : [],
			startTime: rule?.startTime ?? '',
			durationMin: rule?.durationMin ?? null,
			from: rule && rule.validFrom > today ? rule.validFrom : today
		}
	})
	const createRules = useCreateScheduleRules()
	const updateRule = useUpdateScheduleRule()
	const isPending = createRules.isPending || updateRule.isPending
	const [formError, setFormError] = useState<string | null>(null)

	const settings = useOrganizationSettings().data
	// Пока длительность не выбрали вручную — из карточки ученика
	const defaultDuration = getStudentLessonDuration(
		student,
		settings?.defaultLessonDuration ?? FALLBACK_DEFAULT_LESSON_DURATION
	)
	const durationOptions = getLessonDurationOptions(
		settings?.lessonDurations ?? FALLBACK_LESSON_DURATIONS,
		rule?.durationMin ?? student.lessonDuration
	)
	const teachers = useTeachers('active')
	const teacherOptions = (teachers.data?.items ?? []).map(teacher => ({
		value: teacher.id,
		label: teacher.fullName
	}))

	function handleValidSubmit(values: ScheduleFormValues) {
		setFormError(null)

		const common = {
			teacherId: values.teacherId,
			startTime: values.startTime,
			durationMin: values.durationMin ?? defaultDuration
		}
		const callbacks = {
			onSuccess: (schedule: ScheduleRuleListResponse) => {
				const hasConflicts = schedule.items.some(
					item => item.conflictDates.length > 0
				)
				const title = rule
					? 'Расписание изменено'
					: 'Расписание добавлено'

				if (hasConflicts) {
					toast.warning(
						`${title}. На некоторые даты преподаватель занят — они отмечены в карточке.`
					)
				} else {
					toast.success(title)
				}
				onClose()
			},
			onError: (error: unknown) =>
				setFormError(getScheduleErrorMessage(parseApiError(error)))
		}

		if (rule) {
			updateRule.mutate(
				{
					id: rule.id,
					data: {
						...common,
						weekday: values.weekdays[0],
						from: values.from
					}
				},
				callbacks
			)
		} else {
			createRules.mutate(
				{
					data: {
						...common,
						studentId: student.id,
						weekdays: values.weekdays,
						validFrom: values.from
					}
				},
				callbacks
			)
		}
	}

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg'>
				<form
					className='flex min-h-0 flex-col gap-4'
					onSubmit={form.handleSubmit(handleValidSubmit)}
					noValidate
				>
					<DialogHeader className='pr-8'>
						<div className='flex items-start gap-3'>
							<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
								<CalendarSync aria-hidden='true' />
							</div>
							<div className='flex min-w-0 flex-col gap-1'>
								<DialogTitle>
									{rule
										? 'Изменить расписание'
										: 'Занятия каждую неделю'}
								</DialogTitle>
								<DialogDescription>
									{rule
										? 'Изменятся все занятия начиная с выбранной даты. Перенесённые вручную останутся на своих местах.'
										: `${getStudentFullName(student)}. Занятия появятся в календаре на 4 недели вперёд и будут добавляться сами.`}
								</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<FieldGroup>
						<Controller
							name='weekdays'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel id='schedule-weekdays'>
										{rule ? 'День недели' : 'Дни недели'}
									</FieldLabel>
									<div
										role='group'
										aria-labelledby='schedule-weekdays'
										className='grid grid-cols-7 gap-1'
									>
										{WEEKDAYS.map(day => {
											const selected =
												field.value.includes(day.value)

											return (
												<button
													key={day.value}
													type='button'
													aria-label={day.label}
													aria-pressed={selected}
													onClick={() =>
														field.onChange(
															rule
																? [day.value]
																: selected
																	? field.value.filter(
																			value =>
																				value !==
																				day.value
																		)
																	: [
																			...field.value,
																			day.value
																		]
														)
													}
													className={cn(
														'focus-visible:ring-ring h-10 rounded-md border text-sm font-medium focus-visible:ring-2 focus-visible:outline-none',
														selected
															? 'bg-primary text-primary-foreground border-primary'
															: 'hover:bg-muted'
													)}
												>
													{day.short}
												</button>
											)
										})}
									</div>
									{rule ? null : (
										<FieldDescription>
											Если время по дням разное, добавьте
											каждый день отдельно.
										</FieldDescription>
									)}
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						<div className='grid gap-4 sm:grid-cols-2'>
							<Controller
								name='startTime'
								control={form.control}
								render={({ field, fieldState }) => (
									<Field data-invalid={fieldState.invalid}>
										<FieldLabel htmlFor='schedule-time'>
											Начало
										</FieldLabel>
										<Input
											{...field}
											id='schedule-time'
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
										<FieldLabel htmlFor='schedule-duration'>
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
												id='schedule-duration'
												className='w-full data-[size=default]:h-10'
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

						<Controller
							name='teacherId'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor='schedule-teacher'>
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
											id='schedule-teacher'
											aria-invalid={fieldState.invalid}
											className='w-full data-[size=default]:h-10'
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

						<Controller
							name='from'
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor='schedule-from'>
										{rule
											? 'Изменить начиная с'
											: 'Начиная с'}
									</FieldLabel>
									<Input
										{...field}
										id='schedule-from'
										type='date'
										min={today}
										aria-invalid={fieldState.invalid}
										className='h-10'
									/>
									<FieldError errors={[fieldState.error]} />
								</Field>
							)}
						/>

						{timezone !== getBrowserTimezone() ? (
							<p className='text-muted-foreground text-sm'>
								Время — по часам школы (
								{formatTimezoneCity(timezone)}).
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
							onClick={onClose}
						>
							Отмена
						</Button>
						<Button type='submit' disabled={isPending}>
							{isPending
								? 'Сохранение…'
								: rule
									? 'Изменить'
									: 'Добавить'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
