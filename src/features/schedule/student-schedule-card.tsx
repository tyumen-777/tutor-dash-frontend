'use client'

import { CalendarClock, Pencil, Plus, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'

import { SectionCard } from '@/components/profile/profile-cards'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

import { formatTimezoneCity, schoolNow } from '@/lib/school-time'

import { useStudentSchedule } from './api/use-schedule'
import { EndScheduleDialog } from './end-schedule-dialog'
import { ScheduleFormDialog } from './schedule-form-dialog'
import { formatDayMonth, getWeekdayLabel } from './schedule-format'
import type {
	ScheduleRuleResponse,
	StudentResponse
} from '@/api/generated/models'
import {
	useCanManageLessons,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import { StudentVacations } from '@/features/vacations/student-vacations'

type DialogState =
	| { type: 'create' }
	| { type: 'edit' | 'end'; rule: ScheduleRuleResponse }
	| null

/** Weekly lessons of a student: add, change from a date, stop. */
export function StudentScheduleCard({ student }: { student: StudentResponse }) {
	const timezone = useSchoolTimezone()
	const isTeacherOnly = useIsTeacherOnly()
	const canManage = useCanManageLessons() && student.status !== 'ARCHIVED'
	const { data, isPending, isError } = useStudentSchedule(student.id)
	const [dialog, setDialog] = useState<DialogState>(null)
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	const rules = data?.items ?? []

	function getPeriod(rule: ScheduleRuleResponse) {
		return [
			rule.validFrom > today
				? `с ${formatDayMonth(rule.validFrom)}`
				: null,
			rule.validTo ? `до ${formatDayMonth(rule.validTo)}` : null
		]
			.filter(Boolean)
			.join(' ')
	}

	return (
		<SectionCard
			title='Расписание'
			description='Занятия, которые повторяются каждую неделю.'
			icon={CalendarClock}
		>
			{isPending ? (
				<Skeleton className='h-20 w-full rounded-md' />
			) : isError ? (
				<p className='text-sm leading-5 text-[#5D665B]'>
					Не удалось загрузить расписание.
				</p>
			) : (
				<div className='grid gap-3'>
					{student.status === 'PAUSED' && rules.length ? (
						<p className='text-sm leading-5 text-[#5D665B]'>
							Ученик на паузе: занятия вернутся в календарь, когда
							он снова станет активным.
						</p>
					) : null}

					{rules.length ? (
						<ul className='grid gap-2'>
							{rules.map(rule => {
								const name = `${getWeekdayLabel(rule.weekday)}, ${rule.startTime}`
								const period = getPeriod(rule)

								return (
									<li
										key={rule.id}
										className='rounded-md border border-[#D8DED2] bg-[#FBFCF8] p-3'
									>
										<div className='flex items-start gap-1'>
											<div className='min-w-0 flex-1'>
												<p className='leading-5 font-medium text-[#101319]'>
													{name}
												</p>
												<p className='mt-1 text-sm leading-5 text-[#3D453D]'>
													{rule.durationMin} мин
													{isTeacherOnly
														? ''
														: ` · ${rule.teacher.fullName}`}
												</p>
												{period ||
												rule.timezone !== timezone ? (
													<p className='mt-1 text-xs leading-4 text-[#5D665B]'>
														{[
															period,
															rule.timezone !==
															timezone
																? `время: ${formatTimezoneCity(rule.timezone)}`
																: ''
														]
															.filter(Boolean)
															.join(' · ')}
													</p>
												) : null}
											</div>
											{canManage ? (
												<>
													<Button
														type='button'
														size='icon-sm'
														variant='ghost'
														aria-label={`Изменить: ${name}`}
														onClick={() =>
															setDialog({
																type: 'edit',
																rule
															})
														}
													>
														<Pencil aria-hidden />
													</Button>
													<Button
														type='button'
														size='icon-sm'
														variant='ghost'
														aria-label={`Убрать: ${name}`}
														onClick={() =>
															setDialog({
																type: 'end',
																rule
															})
														}
													>
														<X aria-hidden />
													</Button>
												</>
											) : null}
										</div>
										{rule.conflictDates.length ? (
											<p className='mt-2 flex gap-2 rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs leading-4 text-amber-900'>
												<TriangleAlert
													className='size-4 shrink-0'
													aria-hidden
												/>
												<span>
													Преподаватель занят:{' '}
													{rule.conflictDates
														.map(formatDayMonth)
														.join(', ')}
													. На эти даты занятий нет.
												</span>
											</p>
										) : null}
									</li>
								)
							})}
						</ul>
					) : (
						<p className='text-sm leading-5 text-[#5D665B]'>
							Постоянных занятий нет.
						</p>
					)}

					{canManage ? (
						<Button
							type='button'
							size='sm'
							variant='outline'
							className='justify-self-start'
							onClick={() => setDialog({ type: 'create' })}
						>
							<Plus data-icon='inline-start' />
							Добавить
						</Button>
					) : null}

					<StudentVacations student={student} canManage={canManage} />
				</div>
			)}

			{dialog?.type === 'create' ? (
				<ScheduleFormDialog
					student={student}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'edit' ? (
				<ScheduleFormDialog
					student={student}
					rule={dialog.rule}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'end' ? (
				<EndScheduleDialog
					rule={dialog.rule}
					onClose={() => setDialog(null)}
				/>
			) : null}
		</SectionCard>
	)
}
