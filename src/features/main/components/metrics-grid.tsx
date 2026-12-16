import { Banknote, Hourglass, PiggyBank, UsersRound } from 'lucide-react'

import { formatMoney } from '@/lib/format-money'
import { cn } from '@/lib/utils'

import { getPercentChange, pluralize } from '../format'

import { type Metric, MetricCard } from './metric-card'
import type { DashboardSummaryResponse } from '@/api/generated/models'
import { useCanManageExpenses } from '@/features/auth/api/use-organization-role'

function getIncomeMetric({
	currency,
	income,
	finance
}: DashboardSummaryResponse): Metric {
	const change = getPercentChange(income.amount, income.previousAmount)
	const payments = pluralize(income.paymentsCount, {
		one: 'оплата',
		few: 'оплаты',
		many: 'оплат'
	})

	return {
		label: 'Поступления',
		value: formatMoney(income.amount, currency),
		detail: [
			`${payments}, прошлый месяц за те же дни — ${formatMoney(income.previousAmount, currency)}.`,
			finance
				? `За вычетом оплаченных расходов — ${formatMoney(finance.cashFlow, currency)}.`
				: null
		]
			.filter(Boolean)
			.join(' '),
		delta: change === null ? null : `${change > 0 ? '+' : ''}${change}%`,
		trend: change === null ? null : change >= 0 ? 'up' : 'down',
		tone: change !== null && change < 0 ? 'warning' : 'good',
		icon: Banknote
	}
}

// Прибыль и предоплата есть только у ролей с доступом к расходам:
// остальным карточки не показываем вовсе
function getFinanceMetrics({
	currency,
	finance
}: DashboardSummaryResponse): Metric[] {
	if (!finance) return []

	return [
		{
			label: 'Прибыль',
			value: formatMoney(finance.profit, currency),
			detail: `Занятия ${formatMoney(finance.revenue, currency)} − зарплата ${formatMoney(
				finance.teacherPay,
				currency
			)} − прочие расходы ${formatMoney(finance.otherExpenses, currency)}`,
			tone: Number(finance.profit) < 0 ? 'danger' : 'good',
			icon: PiggyBank
		},
		{
			label: 'Предоплата учеников',
			value: formatMoney(finance.prepaid, currency),
			detail: 'Оплаченные, но ещё не проведённые занятия — школа должна их уроками',
			tone: 'good',
			icon: Hourglass
		}
	]
}

function getStudentsMetric({ students }: DashboardSummaryResponse): Metric {
	return {
		label: 'Активные ученики',
		value: String(students.activeCount),
		detail: `${pluralize(students.newCount, {
			one: 'новый',
			few: 'новых',
			many: 'новых'
		})} за 30 дней`,
		delta: students.newCount ? `+${students.newCount}` : null,
		trend: students.newCount ? 'up' : null,
		tone: 'good',
		icon: UsersRound
	}
}

function getLoadingMetrics(canSeeFinance: boolean): Metric[] {
	return [
		{ label: 'Поступления', icon: Banknote },
		...(canSeeFinance
			? [
					{ label: 'Прибыль', icon: PiggyBank },
					{ label: 'Предоплата учеников', icon: Hourglass }
				]
			: []),
		{ label: 'Активные ученики', icon: UsersRound }
	].map(metric => ({
		...metric,
		value: '—',
		detail: 'Загрузка…',
		tone: 'good'
	}))
}

export function MetricsGrid({
	summary
}: {
	summary?: DashboardSummaryResponse
}) {
	const canSeeFinance = useCanManageExpenses()
	const metrics = summary
		? [
				getIncomeMetric(summary),
				...getFinanceMetrics(summary),
				getStudentsMetric(summary)
			]
		: getLoadingMetrics(canSeeFinance)

	return (
		<section className='flex flex-col gap-2'>
			<div
				className={cn(
					'grid gap-3 sm:grid-cols-2',
					metrics.length > 2 && 'xl:grid-cols-4'
				)}
			>
				{metrics.map(metric => (
					<MetricCard key={metric.label} metric={metric} />
				))}
			</div>
			{summary?.finance ? (
				<p className='text-xs leading-5 text-[#66715F]'>
					Прибыль считается по проведённым в месяце занятиям: цена
					занятия — стоимость пакета, делённая на число занятий в нём.
					Зарплата учитывается в месяце занятий, а не в день выплаты.
					Занятие в долг даёт выручку только после оплаты, а зарплату
					— сразу, поэтому долги временно занижают прибыль. Если
					изменить сумму или число занятий в оплате, пересчитается и
					стоимость уже проведённых занятий из этого пакета.
				</p>
			) : null}
		</section>
	)
}
