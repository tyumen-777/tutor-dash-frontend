'use client'

import { Palmtree, Pencil, Send, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { schoolNow } from '@/lib/school-time'

import { useVacations } from './api/use-vacations'
import { DeleteVacationDialog } from './delete-vacation-dialog'
import { VacationDialog } from './vacation-dialog'
import {
	addDays,
	findVacation,
	formatDay,
	formatVacationDays,
	getReturnDay,
	getVacationName
} from './vacation-format'
import { VacationNoticeDialog } from './vacation-notice-dialog'
import type { StudentResponse, VacationResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { getStudentFullName } from '@/features/students/format'

// Каникулы школы, до которых дальше, к новым каникулам ученика не относятся
const SCHOOL_VACATION_DAYS_AHEAD = 28

type DialogState =
	| { type: 'create'; initialFrom?: string }
	| { type: 'edit' | 'delete' | 'notice'; vacation: VacationResponse }
	| null

/** Current and upcoming vacations of a student and of the school. */
export function StudentVacations({
	student,
	canManage
}: {
	student: StudentResponse
	canManage: boolean
}) {
	const timezone = useSchoolTimezone()
	const { data, isError } = useVacations(student.id)
	const [dialog, setDialog] = useState<DialogState>(null)
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	const vacations = (data?.items ?? []).filter(item => item.dateTo >= today)
	const current = { id: student.id, name: getStudentFullName(student) }

	// Обычно ученик выходит позже школы: начинаем сразу после её каникул
	function getInitialFrom() {
		const school = vacations.find(
			item =>
				!item.studentId &&
				item.dateFrom <= addDays(today, SCHOOL_VACATION_DAYS_AHEAD)
		)
		const from = school ? addDays(school.dateTo, 1) : undefined

		return from && !findVacation(vacations, from) ? from : undefined
	}

	return (
		<>
			{isError ? (
				<p className='text-sm leading-5 text-[#5D665B]'>
					Не удалось загрузить каникулы.
				</p>
			) : null}

			{vacations.length ? (
				<ul className='grid gap-2' aria-label='Каникулы'>
					{vacations.map(vacation => {
						const days = formatVacationDays(vacation)

						return (
							<li
								key={vacation.id}
								className='flex items-start gap-2 rounded-md border border-[#D8DED2] bg-[#F1F5EF] p-3 text-sm leading-5'
							>
								<Palmtree
									className='mt-0.5 size-4 shrink-0 text-[#1F5A3D]'
									aria-hidden
								/>
								<div className='min-w-0 flex-1'>
									<p className='font-medium break-words text-[#101319]'>
										{vacation.studentId
											? 'Каникулы ученика'
											: `${getVacationName(vacation)} · вся школа`}
									</p>
									<p className='text-[#3D453D]'>{days}</p>
									<p className='text-xs leading-4 text-[#5D665B]'>
										Занятия снова с{' '}
										{formatDay(
											getReturnDay(
												vacations,
												vacation.dateTo
											)
										)}
									</p>
								</div>
								{canManage && vacation.studentId ? (
									<>
										<Button
											type='button'
											size='icon-sm'
											variant='ghost'
											title='Сообщить в Telegram'
											aria-label={`Сообщить в Telegram: ${days}`}
											onClick={() =>
												setDialog({
													type: 'notice',
													vacation
												})
											}
										>
											<Send aria-hidden />
										</Button>
										<Button
											type='button'
											size='icon-sm'
											variant='ghost'
											aria-label={`Изменить каникулы: ${days}`}
											onClick={() =>
												setDialog({
													type: 'edit',
													vacation
												})
											}
										>
											<Pencil aria-hidden />
										</Button>
										<Button
											type='button'
											size='icon-sm'
											variant='ghost'
											aria-label={`Удалить каникулы: ${days}`}
											onClick={() =>
												setDialog({
													type: 'delete',
													vacation
												})
											}
										>
											<X aria-hidden />
										</Button>
									</>
								) : null}
							</li>
						)
					})}
				</ul>
			) : null}

			{canManage ? (
				<Button
					type='button'
					size='sm'
					variant='outline'
					className='justify-self-start'
					disabled={!data}
					onClick={() =>
						setDialog({
							type: 'create',
							initialFrom: getInitialFrom()
						})
					}
				>
					<Palmtree data-icon='inline-start' />
					Добавить каникулы
				</Button>
			) : null}

			{dialog?.type === 'create' ? (
				<VacationDialog
					student={current}
					initialFrom={dialog.initialFrom}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'edit' ? (
				<VacationDialog
					student={current}
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'notice' ? (
				<VacationNoticeDialog
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'delete' ? (
				<DeleteVacationDialog
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
		</>
	)
}
