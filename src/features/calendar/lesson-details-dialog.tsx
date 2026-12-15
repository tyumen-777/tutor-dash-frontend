'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { Check, UserX } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

import { formatMoney } from '@/lib/format-money'
import { formatTimezoneCity, toSchoolTime } from '@/lib/school-time'

import {
	LESSON_STATE_LABELS,
	formatLessonTime,
	getLessonState
} from './calendar-layout'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type { LessonAttendance, LessonResponse } from '@/api/generated/models'
import { useStudentsControllerGetStudent } from '@/api/generated/students/students'
import {
	useCanManageLessons,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import { formatLessons } from '@/features/income/payment-options'
import { useCompleteLesson } from '@/features/lessons/api/use-lesson-mutations'
import { getStudentFullName } from '@/features/students/format'

const STATE_BADGES = {
	planned: 'secondary',
	unmarked: 'warning',
	held: 'success',
	missed: 'destructive'
} as const

/**
 * Lesson card of the calendar: marks a started planned lesson as held or
 * missed and opens the other actions.
 */
export function LessonDetailsDialog({
	lesson,
	onClose,
	onReschedule,
	onEdit,
	onCancel
}: {
	lesson: LessonResponse
	onClose: () => void
	onReschedule: () => void
	onEdit: () => void
	onCancel: () => void
}) {
	const timezone = useSchoolTimezone()
	const canManage = useCanManageLessons()
	const isTeacherOnly = useIsTeacherOnly()
	const canMark = canManage || isTeacherOnly
	const complete = useCompleteLesson()
	const student = useStudentsControllerGetStudent(lesson.student?.id ?? '', {
		query: { enabled: lesson.student !== null }
	}).data
	const [topic, setTopic] = useState(lesson.topic ?? '')
	const [homework, setHomework] = useState('')
	const [openedAt] = useState(() => dayjs())

	const startsAt = toSchoolTime(lesson.startsAt, timezone)
	const planned = lesson.status === 'SCHEDULED'
	const started = !startsAt.isAfter(openedAt)
	const state = getLessonState(lesson, openedAt)
	const studentTimezone = student?.timezone
	const studentTime =
		planned && studentTimezone && studentTimezone !== timezone
			? `У ученика ${toSchoolTime(lesson.startsAt, studentTimezone).locale('ru').format('HH:mm, D MMMM')} (${formatTimezoneCity(studentTimezone)})`
			: null
	const apiError = complete.error ? parseApiError(complete.error) : null
	const errorMessage = !apiError
		? null
		: hasMessage(apiError, 'no longer planned')
			? 'Занятие уже отметили, перенесли или отменили.'
			: (getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)

	function handleMark(attendance: LessonAttendance) {
		complete.mutate(
			{
				id: lesson.id,
				data: {
					attendance,
					topic: topic.trim(),
					homework: homework.trim()
				}
			},
			{
				onSuccess: held => {
					const title =
						attendance === 'MISSED'
							? 'Пропуск отмечен'
							: 'Занятие проведено'
					const pay = held.teacherPay
						? `, преподавателю начислено ${formatMoney(held.teacherPay, held.currency)}`
						: ''

					toast.success(
						`${title}${pay}${held.debt ? '. Оплаченных занятий нет, записано в долг' : ''}`
					)
					onClose()
				}
			}
		)
	}

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md'>
				<DialogHeader className='pr-8'>
					<DialogTitle>
						{!lesson.student ? (
							'Без ученика'
						) : isTeacherOnly && !student ? (
							// На замене ученик не закреплён за преподавателем,
							// и его карточка не откроется
							getStudentFullName(lesson.student)
						) : (
							<Link
								href={`/student/${lesson.student.id}`}
								className='hover:underline'
							>
								{getStudentFullName(lesson.student)}
							</Link>
						)}
					</DialogTitle>
					<DialogDescription>
						{startsAt.locale('ru').format('dddd, D MMMM')},{' '}
						{formatLessonTime(lesson, timezone)} ·{' '}
						{lesson.teacher.fullName}
					</DialogDescription>
				</DialogHeader>

				<div className='flex flex-col gap-1 text-sm'>
					<div className='flex flex-wrap items-center gap-2'>
						<Badge variant={STATE_BADGES[state]}>
							{LESSON_STATE_LABELS[state]}
						</Badge>
						{lesson.debt && !lesson.debt.settledAt ? (
							<Badge variant='warning'>В долг</Badge>
						) : null}
						{student ? (
							<span className='text-muted-foreground'>
								{student.lessonsLeft > 0
									? `Осталось ${formatLessons(student.lessonsLeft)}`
									: student.lessonsLeft < 0
										? `Долг: ${formatLessons(-student.lessonsLeft)}`
										: 'Оплаченных занятий нет'}
							</span>
						) : null}
					</div>
					{studentTime ? (
						<p className='text-muted-foreground'>{studentTime}</p>
					) : null}
					{!planned && lesson.teacherPay ? (
						<p className='text-muted-foreground'>
							Преподавателю{' '}
							{formatMoney(lesson.teacherPay, lesson.currency)}
						</p>
					) : null}
					{lesson.topic && !(planned && started && canMark) ? (
						<p>Тема: {lesson.topic}</p>
					) : null}
					{lesson.homework ? (
						<p className='whitespace-pre-line'>
							Домашнее задание: {lesson.homework}
						</p>
					) : null}
				</div>

				{planned && started && canMark ? (
					<>
						<Field>
							<FieldLabel htmlFor='mark-topic'>Тема</FieldLabel>
							<Input
								id='mark-topic'
								value={topic}
								maxLength={500}
								placeholder='Необязательно'
								className='h-10'
								onChange={event => setTopic(event.target.value)}
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor='mark-homework'>
								Домашнее задание
							</FieldLabel>
							<Textarea
								id='mark-homework'
								rows={2}
								value={homework}
								maxLength={2000}
								placeholder='Необязательно'
								onChange={event =>
									setHomework(event.target.value)
								}
							/>
						</Field>
						<div className='grid grid-cols-2 gap-2'>
							<Button
								size='lg'
								disabled={complete.isPending}
								onClick={() => handleMark('ATTENDED')}
							>
								<Check data-icon='inline-start' />
								Проведено
							</Button>
							<Button
								size='lg'
								variant='outline'
								disabled={complete.isPending}
								onClick={() => handleMark('MISSED')}
							>
								<UserX data-icon='inline-start' />
								Пропущено
							</Button>
						</div>
						<p className='text-muted-foreground text-xs'>
							В обоих случаях у ученика спишется одно занятие.
							«Пропущено» — если он не пришёл или отменил слишком
							поздно.
						</p>
					</>
				) : null}

				{planned && !started && canMark ? (
					<p className='text-muted-foreground text-sm'>
						Отметить занятие можно будет после его начала.
					</p>
				) : null}

				{errorMessage ? (
					<p role='alert' className='text-destructive text-sm'>
						{errorMessage}
					</p>
				) : null}

				{planned && lesson.scheduleRuleId ? (
					<p className='text-muted-foreground text-sm'>
						Повторяется каждую неделю.
						{canManage && lesson.student ? (
							<>
								{' '}
								Здесь меняется только это занятие, всё
								расписание —{' '}
								<Link
									href={`/student/${lesson.student.id}`}
									className='text-foreground underline'
								>
									в карточке ученика
								</Link>
								.
							</>
						) : null}
					</p>
				) : null}

				{planned && canManage ? (
					<div className='flex flex-wrap gap-2 border-t pt-4'>
						<Button variant='outline' onClick={onReschedule}>
							Перенести
						</Button>
						<Button
							variant='ghost'
							className='text-destructive'
							onClick={onCancel}
						>
							Отменить занятие
						</Button>
					</div>
				) : null}
				{!planned && canMark ? (
					<div className='flex flex-wrap gap-2 border-t pt-4'>
						<Button variant='outline' onClick={onEdit}>
							Изменить
						</Button>
						{canManage && !lesson.payoutExpenseId ? (
							<Button
								variant='ghost'
								className='text-destructive'
								onClick={onCancel}
							>
								Отменить занятие
							</Button>
						) : null}
					</div>
				) : null}
			</DialogContent>
		</Dialog>
	)
}
