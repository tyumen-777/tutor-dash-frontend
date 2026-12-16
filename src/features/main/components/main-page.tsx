'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'

import { useDashboardSummary } from '../api/use-dashboard-summary'

import { ActionPrioritiesCard } from './action-priorities-card'
import { DayScheduleCard } from './day-schedule-card'
import { LowBalanceCard } from './low-balance-card'
import { MetricsGrid } from './metrics-grid'
import { StudentHealthCard } from './student-health-card'
import { TeachersWorkloadCard } from './teachers-workload-card'

export default function MainPage() {
	const { data: summary, isError } = useDashboardSummary()
	const today = summary ? dayjs(summary.today).locale('ru') : null

	return (
		<main className='min-h-svh bg-[#FBFCF8] text-[#101319]'>
			<div className='mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-6'>
				<header className='space-y-1'>
					<h1 className='text-2xl font-semibold'>
						Сводка школы{today ? ` за ${today.format('MMMM')}` : ''}
					</h1>
					<p className='text-sm text-[#66715F]'>
						{today
							? `Сегодня, ${today.format('D MMMM')}`
							: 'Деньги, ученики и занятия'}
					</p>
				</header>

				{isError ? (
					<p
						role='alert'
						className='rounded-md border border-[#F0C9C2] bg-[#FFF4F1] px-4 py-3 text-sm text-[#8F332A]'
					>
						Не удалось загрузить сводку. Обновите страницу или
						попробуйте позже.
					</p>
				) : null}

				<MetricsGrid summary={summary} />

				<section className='grid items-start gap-4 xl:grid-cols-2'>
					<ActionPrioritiesCard summary={summary} />
					<DayScheduleCard lessons={summary?.todayLessons} />
				</section>

				<LowBalanceCard summary={summary} />

				<section className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]'>
					<TeachersWorkloadCard teachers={summary?.teachers} />
					<StudentHealthCard summary={summary} />
				</section>
			</div>
		</main>
	)
}
