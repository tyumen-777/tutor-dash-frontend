'use client'

import { createColumnHelper } from '@tanstack/react-table'
import { ArrowUpDown, MoreHorizontal } from 'lucide-react'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

import { type DataTableFeatures } from '@/lib/data-table-features'
import { formatMoney } from '@/lib/format-money'
import { toSchoolTime } from '@/lib/school-time'

import {
	LESSON_STATUS_BADGE_VARIANTS,
	LESSON_STATUS_LABELS
} from './lesson-options'
import type { LessonResponse } from '@/api/generated/models'
import { getStudentFullName } from '@/features/students/format'

const columnHelper = createColumnHelper<DataTableFeatures, LessonResponse>()

export function getColumns({
	canManage,
	canEdit = canManage,
	canDelete,
	showTeacher = true,
	timezone,
	onEdit,
	onCancel,
	onDelete
}: {
	/** Edit and cancel held lessons. */
	canManage: boolean
	/** Edit only (a teacher edits topic and homework of own lessons). */
	canEdit?: boolean
	canDelete: boolean
	/** A teacher sees only own lessons, so the teacher column is noise. */
	showTeacher?: boolean
	timezone: string
	onEdit: (lesson: LessonResponse) => void
	onCancel: (lesson: LessonResponse) => void
	onDelete: (lesson: LessonResponse) => void
}) {
	const columns = columnHelper.columns([
		columnHelper.accessor('startsAt', {
			header: ({ column }) => (
				<Button
					variant='ghost'
					onClick={() =>
						column.toggleSorting(column.getIsSorted() === 'asc')
					}
					className='-ml-2'
				>
					Дата
					<ArrowUpDown className='ml-2 h-4 w-4' />
				</Button>
			),
			cell: ({ row }) => {
				const startsAt = toSchoolTime(row.original.startsAt, timezone)

				return (
					<div className='tabular-nums'>
						<span>{startsAt.format('DD.MM.YYYY')}</span>
						<span className='text-muted-foreground ml-2'>
							{startsAt.format('HH:mm')}
						</span>
					</div>
				)
			}
		}),
		columnHelper.accessor(
			lesson =>
				lesson.student ? getStudentFullName(lesson.student) : '',
			{
				id: 'student',
				header: 'Ученик',
				cell: ({ row, getValue }) => (
					<div className='max-w-64 min-w-40 whitespace-normal'>
						{row.original.student ? (
							<Link
								href={`/student/${row.original.student.id}`}
								className='font-medium hover:underline'
							>
								{getValue()}
							</Link>
						) : (
							'—'
						)}
						{row.original.topic ? (
							<p className='text-muted-foreground text-xs'>
								{row.original.topic}
							</p>
						) : null}
					</div>
				)
			}
		),
		columnHelper.accessor(lesson => lesson.teacher.fullName, {
			id: 'teacher',
			header: 'Преподаватель',
			cell: ({ row, getValue }) => (
				<Link
					href={`/teacher/${row.original.teacher.id}`}
					className='hover:underline'
				>
					{getValue()}
				</Link>
			)
		}),
		columnHelper.accessor('durationMin', {
			header: () => <div className='text-right'>Длительность</div>,
			cell: ({ row }) => (
				<div className='text-right tabular-nums'>
					{row.original.durationMin} мин
				</div>
			)
		}),
		columnHelper.accessor(lesson => Number(lesson.teacherPay ?? 0), {
			id: 'teacherPay',
			header: () => <div className='text-right'>Преподавателю</div>,
			cell: ({ row }) => {
				const { teacherPay, teacherRate, currency, status } =
					row.original

				return (
					<div className='text-right'>
						<div
							className={
								status === 'COMPLETED'
									? 'font-medium tabular-nums'
									: 'text-muted-foreground tabular-nums line-through'
							}
						>
							{teacherPay === null
								? '—'
								: formatMoney(teacherPay, currency)}
						</div>
						{teacherRate !== null ? (
							<p className='text-muted-foreground text-xs tabular-nums'>
								ставка {formatMoney(teacherRate, currency)}/ч
							</p>
						) : null}
						{row.original.payoutExpenseId ? (
							<Badge variant='success' className='mt-1'>
								Выплачено
							</Badge>
						) : null}
					</div>
				)
			}
		}),
		columnHelper.accessor('status', {
			header: 'Статус',
			cell: ({ row }) => (
				<div className='max-w-56 min-w-44 whitespace-normal'>
					<Badge
						variant={
							LESSON_STATUS_BADGE_VARIANTS[row.original.status]
						}
					>
						{LESSON_STATUS_LABELS[row.original.status]}
					</Badge>
					{row.original.debt &&
					row.original.status === 'COMPLETED' ? (
						<Badge
							variant={
								row.original.debt.settledAt
									? 'outline'
									: 'warning'
							}
							className='ml-1'
							title={
								row.original.debt.settledAt
									? `Погашено оплатой ${toSchoolTime(row.original.debt.settledAt, timezone).format('DD.MM.YYYY')}`
									: 'Спишется со следующей оплаты'
							}
						>
							{row.original.debt.settledAt
								? 'Долг погашен'
								: 'В долг'}
						</Badge>
					) : null}
					{row.original.cancelReason ? (
						<p className='text-muted-foreground mt-1 text-xs'>
							{row.original.cancelReason}
						</p>
					) : null}
					{row.original.deleteReason ? (
						<p className='mt-1 text-xs'>
							{row.original.deleteReason}
						</p>
					) : null}
					{row.original.deletedAt ? (
						<p className='text-muted-foreground text-xs'>
							{row.original.deletedBy?.name ??
								'Пользователь удалён'}
							,{' '}
							{toSchoolTime(
								row.original.deletedAt,
								timezone
							).format('DD.MM.YYYY HH:mm')}
						</p>
					) : null}
				</div>
			)
		}),
		columnHelper.display({
			id: 'actions',
			cell: ({ row }) => {
				const lesson = row.original
				// Изменить и отменить можно только проведённое занятие
				const editable = canEdit && lesson.status === 'COMPLETED'
				// Выплаченное занятие нельзя отменить или удалить, пока
				// не отменена выплата
				const paidOut = lesson.payoutExpenseId !== null
				const deletable =
					canDelete &&
					(lesson.status === 'COMPLETED' ||
						lesson.status === 'CANCELED')

				return (
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									variant='ghost'
									className='h-8 w-8 p-0'
								/>
							}
						>
							<span className='sr-only'>Open menu</span>
							<MoreHorizontal className='h-4 w-4' />
						</DropdownMenuTrigger>
						<DropdownMenuContent align='end' className='min-w-48'>
							<DropdownMenuLabel>Действия</DropdownMenuLabel>
							{lesson.student ? (
								<DropdownMenuItem
									render={
										<Link
											href={`/student/${lesson.student.id}`}
										/>
									}
								>
									Профиль ученика
								</DropdownMenuItem>
							) : null}
							{showTeacher ? (
								<DropdownMenuItem
									render={
										<Link
											href={`/teacher/${lesson.teacher.id}`}
										/>
									}
								>
									Профиль преподавателя
								</DropdownMenuItem>
							) : null}
							{editable || deletable ? (
								<DropdownMenuSeparator />
							) : null}
							{editable ? (
								<>
									<DropdownMenuItem
										onClick={() => onEdit(lesson)}
									>
										Изменить занятие
									</DropdownMenuItem>
									{canManage ? (
										<DropdownMenuItem
											variant='destructive'
											disabled={paidOut}
											onClick={() => onCancel(lesson)}
										>
											Отменить занятие
										</DropdownMenuItem>
									) : null}
								</>
							) : null}
							{deletable ? (
								<DropdownMenuItem
									variant='destructive'
									disabled={paidOut}
									onClick={() => onDelete(lesson)}
								>
									Удалить занятие
								</DropdownMenuItem>
							) : null}
							{paidOut &&
							((editable && canManage) || deletable) ? (
								<p className='text-muted-foreground max-w-48 px-2 py-1.5 text-xs'>
									Занятие вошло в выплату. Чтобы отменить или
									удалить его, отмените выплату в расходах.
								</p>
							) : null}
						</DropdownMenuContent>
					</DropdownMenu>
				)
			}
		})
	])

	return showTeacher
		? columns
		: columns.filter(column => column.id !== 'teacher')
}
