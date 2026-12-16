import { GraduationCap } from 'lucide-react'
import Link from 'next/link'

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { formatHours, pluralize } from '../format'

import type { DashboardSummaryResponseTeachersItem } from '@/api/generated/models'

export function TeachersWorkloadCard({
	teachers
}: {
	teachers?: DashboardSummaryResponseTeachersItem[]
}) {
	return (
		<Card className='rounded-lg border-[#D8DED2] bg-white shadow-none'>
			<CardHeader>
				<CardTitle>Загрузка преподавателей</CardTitle>
				<CardDescription>
					Все активные преподаватели по проведённым часам за месяц.
				</CardDescription>
			</CardHeader>
			<CardContent className='space-y-4'>
				{teachers?.map(teacher => (
					<div
						key={teacher.id}
						className='grid grid-cols-2 gap-3 rounded-md border border-[#D8DED2] p-3 sm:grid-cols-[minmax(0,1fr)_96px_88px]'
					>
						<div className='col-span-2 min-w-0 space-y-1 sm:col-span-1'>
							<div className='flex items-center gap-2'>
								<GraduationCap
									className='size-4 shrink-0 text-[#3F7A54]'
									aria-hidden='true'
								/>
								<Link
									href={`/teacher/${teacher.id}`}
									className='truncate text-sm font-semibold hover:underline'
								>
									{teacher.fullName}
								</Link>
							</div>
							<p className='text-xs text-[#66715F]'>
								{pluralize(teacher.lessonsCount, {
									one: 'занятие',
									few: 'занятия',
									many: 'занятий'
								})}
							</p>
						</div>
						<div>
							<p className='text-xs text-[#66715F]'>Часы</p>
							<p className='font-mono text-lg font-semibold'>
								{formatHours(teacher.minutes)}
							</p>
						</div>
						<div>
							<p className='text-xs text-[#66715F]'>Ученики</p>
							<p className='font-mono text-lg font-semibold'>
								{teacher.studentsCount}
							</p>
						</div>
					</div>
				))}

				{!teachers?.length ? (
					<p className='rounded-md border border-[#D8DED2] p-3 text-sm leading-5 text-[#66715F]'>
						{teachers
							? 'Активных преподавателей нет.'
							: 'Загрузка…'}
					</p>
				) : null}
			</CardContent>
		</Card>
	)
}
