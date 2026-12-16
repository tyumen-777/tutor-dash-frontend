import type { LucideIcon } from 'lucide-react'
import {
	CalendarOff,
	CheckCircle2,
	CircleAlert,
	HandCoins,
	ReceiptText
} from 'lucide-react'
import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { formatMoney } from '@/lib/format-money'
import { toSchoolTime } from '@/lib/school-time'
import { cn } from '@/lib/utils'

import { pluralize } from '../format'

import type { DashboardSummaryResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'
import { DAY_FORMAT } from '@/features/calendar/calendar-filters'
import { getStudentFullName } from '@/features/students/format'

type ActionAlert = {
	key: string
	title: string
	text: ReactNode
	tone: 'warning' | 'danger'
	icon: LucideIcon
}

const linkClassName = 'font-medium text-[#101319] underline-offset-2 underline'

type StudentItem = {
	id: string
	firstName: string
	lastName: string | null
	note?: string
}

function StudentLinks({
	students,
	total
}: {
	students: StudentItem[]
	total: number
}) {
	const rest = total - students.length

	return (
		<>
			{students.map((student, index) => (
				<Fragment key={student.id}>
					{index > 0 ? ', ' : null}
					<Link
						href={`/student/${student.id}`}
						className={linkClassName}
					>
						{getStudentFullName(student)}
					</Link>
					{student.note ? ` (${student.note})` : null}
				</Fragment>
			))}
			{rest > 0 ? ` и ещё ${rest}` : null}.
		</>
	)
}

function getAlerts(
	summary: DashboardSummaryResponse,
	timezone: string
): ActionAlert[] {
	const alerts: ActionAlert[] = []
	const { expenses, attention } = summary
	const { unmarkedLessons, lessonDebts, withoutLessons } = attention

	if (unmarkedLessons.count > 0 && unmarkedLessons.oldestStartsAt) {
		const oldest = toSchoolTime(unmarkedLessons.oldestStartsAt, timezone)

		alerts.push({
			key: 'unmarked',
			title: `${pluralize(unmarkedLessons.count, {
				one: 'занятие ждёт',
				few: 'занятия ждут',
				many: 'занятий ждут'
			})} отметки`,
			text: (
				<>
					Без отметки они не попадают в прибыль, зарплату и остатки.{' '}
					<Link
						href={`/calendar?date=${oldest.format(DAY_FORMAT)}`}
						className={linkClassName}
					>
						Открыть самое раннее, {oldest.format('DD.MM')}
					</Link>
				</>
			),
			tone: 'danger',
			icon: CircleAlert
		})
	}

	if (lessonDebts.lessonsCount > 0) {
		alerts.push({
			key: 'debts',
			title: `${pluralize(lessonDebts.lessonsCount, {
				one: 'занятие',
				few: 'занятия',
				many: 'занятий'
			})} в долг`,
			text: (
				<>
					Напомните об оплате:{' '}
					<StudentLinks
						students={lessonDebts.students.map(student => ({
							...student,
							note: String(student.lessonsCount)
						}))}
						total={lessonDebts.studentsCount}
					/>
				</>
			),
			tone: 'danger',
			icon: HandCoins
		})
	}

	if (withoutLessons.count > 0) {
		alerts.push({
			key: 'without-lessons',
			title: `${pluralize(withoutLessons.count, {
				one: 'активный ученик',
				few: 'активных ученика',
				many: 'активных учеников'
			})} без будущих занятий`,
			text: (
				<>
					Запланируйте занятия или поставьте на паузу:{' '}
					<StudentLinks
						students={withoutLessons.students}
						total={withoutLessons.count}
					/>
				</>
			),
			tone: 'warning',
			icon: CalendarOff
		})
	}

	if (expenses && expenses.pendingCount > 0) {
		alerts.push({
			key: 'expenses',
			title: pluralize(expenses.pendingCount, {
				one: 'неоплаченный расход',
				few: 'неоплаченных расхода',
				many: 'неоплаченных расходов'
			}),
			text: (
				<>
					На сумму{' '}
					{formatMoney(expenses.pendingAmount, summary.currency)}.{' '}
					<Link href='/expenses' className={linkClassName}>
						Открыть расходы
					</Link>
				</>
			),
			tone: 'warning',
			icon: ReceiptText
		})
	}

	return alerts
}

export function ActionPrioritiesCard({
	summary
}: {
	summary?: DashboardSummaryResponse
}) {
	const timezone = useSchoolTimezone()
	const alerts = summary ? getAlerts(summary, timezone) : []

	return (
		<Card className='rounded-lg border-[#D8DED2] bg-[#F3F6EF] shadow-none'>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<CheckCircle2 className='size-5 text-[#1F5A3D]' />
					Что сделать сегодня
				</CardTitle>
				<CardDescription>
					Дела, без которых теряются деньги и ученики.
				</CardDescription>
			</CardHeader>
			<CardContent className='space-y-3'>
				{alerts.map(alert => {
					const Icon = alert.icon

					return (
						<div
							key={alert.key}
							className='grid grid-cols-[36px_minmax(0,1fr)] gap-3 rounded-md border border-[#D8DED2] bg-white p-3'
						>
							<div
								className={cn(
									'flex size-9 items-center justify-center rounded-md',
									alert.tone === 'danger'
										? 'bg-[#FFE4DE] text-[#A33D32]'
										: 'bg-[#FFF3C4] text-[#806129]'
								)}
							>
								<Icon className='size-4' aria-hidden='true' />
							</div>
							<div className='min-w-0'>
								<p className='text-sm leading-5 font-semibold'>
									{alert.title}
								</p>
								<p className='text-sm leading-5 text-[#66715F]'>
									{alert.text}
								</p>
							</div>
						</div>
					)
				})}

				{!alerts.length ? (
					<p className='rounded-md border border-[#D8DED2] bg-white p-3 text-sm leading-5 text-[#66715F]'>
						{summary
							? 'Срочных дел нет: занятия отмечены, долгов нет.'
							: 'Загрузка…'}
					</p>
				) : null}
			</CardContent>
		</Card>
	)
}
