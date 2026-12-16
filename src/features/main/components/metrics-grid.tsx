import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import {
	Banknote,
	BookOpenCheck,
	PiggyBank,
	RefreshCw,
	UsersRound
} from 'lucide-react'

import { formatMoney } from '@/lib/format-money'

import { getPercentChange, pluralize } from '../format'

import { type Metric, MetricCard } from './metric-card'
import type { DashboardSummaryResponse } from '@/api/generated/models'
import { useCanManageExpenses } from '@/features/auth/api/use-organization-role'

function getChange(
	current: string,
	previous: string
): Pick<Metric, 'delta' | 'trend' | 'tone'> {
	const change = getPercentChange(current, previous)

	if (change === null) return { tone: 'good' }

	return {
		delta: `${change > 0 ? '+' : ''}${change}%`,
		trend: change >= 0 ? 'up' : 'down',
		tone: change < 0 ? 'warning' : 'good'
	}
}

// Выручка и прибыль есть только у ролей с доступом к расходам:
// остальным карточки не показываем вовсе
function getFinanceMetrics({
	currency,
	finance
}: DashboardSummaryResponse): Metric[] {
	if (!finance) return []

	const revenue = Number(finance.revenue)
	const profit = Number(finance.profit)
	const refundDifference = Number(finance.refundDifference)
	const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : null

	return [
		{
			label: 'Выручка',
			value: formatMoney(finance.revenue, currency),
			detail: `За проведённые занятия. Прошлый месяц за те же дни — ${formatMoney(
				finance.previousRevenue,
				currency
			)}`,
			...getChange(finance.revenue, finance.previousRevenue),
			icon: BookOpenCheck
		},
		{
			label: 'Прибыль',
			value: formatMoney(finance.profit, currency),
			detail: `${margin === null ? '' : `Маржа ${margin}%. `}Выручка − зарплата ${formatMoney(
				finance.teacherPay,
				currency
			)} − прочие расходы ${formatMoney(finance.otherExpenses, currency)}${
				refundDifference
					? ` ${refundDifference > 0 ? '+ удержано при возвратах' : '− возвращено сверх стоимости'} ${formatMoney(Math.abs(refundDifference), currency)}`
					: ''
			}`,
			tone: profit < 0 ? 'danger' : 'good',
			icon: PiggyBank
		}
	]
}

function getIncomeMetric({
	currency,
	income,
	finance
}: DashboardSummaryResponse): Metric {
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
			Number(income.refundedAmount)
				? `Возвраты ${formatMoney(income.refundedAmount, currency)} уже вычтены.`
				: null,
			finance
				? `После расходов осталось ${formatMoney(finance.cashFlow, currency)}. Предоплата за будущие занятия — ${formatMoney(finance.prepaid, currency)}.`
				: null
		]
			.filter(Boolean)
			.join(' '),
		...getChange(income.amount, income.previousAmount),
		icon: Banknote
	}
}

function getStudentsMetric({ students }: DashboardSummaryResponse): Metric {
	const { attendingCount, joinedCount, leftCount, activeCount } = students
	const net = joinedCount - leftCount

	return {
		label: 'Занимаются',
		value: String(attendingCount),
		detail: `Были на занятии за 30 дней. Пришли: ${joinedCount}, ушли: ${leftCount}. В статусе «Активный» — ${activeCount}`,
		delta: net ? `${net > 0 ? '+' : ''}${net}` : null,
		trend: net < 0 ? 'down' : 'up',
		tone: net < 0 ? 'warning' : 'good',
		icon: UsersRound
	}
}

function getRenewalsMetric({ renewals }: DashboardSummaryResponse): Metric {
	const { from, to, endedCount, renewedCount } = renewals
	const formatDay = (date: string) => dayjs(date).locale('ru').format('D MMM')
	const period = `${formatDay(from)} – ${formatDay(to)}`

	if (endedCount === 0) {
		return {
			label: 'Продления',
			value: '—',
			detail: `Ни у кого не закончился пакет за ${period}`,
			tone: 'good',
			icon: RefreshCw
		}
	}

	return {
		label: 'Продления',
		value: `${renewedCount} из ${endedCount}`,
		detail: `${Math.round((renewedCount / endedCount) * 100)}% купили новый пакет за 14 дней или заранее. Пакеты, которые закончились ${period}`,
		tone: renewedCount / endedCount < 0.5 ? 'warning' : 'good',
		icon: RefreshCw
	}
}

function getLoadingMetric(
	label: Metric['label'],
	icon: Metric['icon']
): Metric {
	return { label, icon, value: '—', detail: 'Загрузка…', tone: 'good' }
}

export function MetricsGrid({
	summary
}: {
	summary?: DashboardSummaryResponse
}) {
	const canSeeFinance = useCanManageExpenses()
	const moneyMetrics = summary
		? [...getFinanceMetrics(summary), getIncomeMetric(summary)]
		: [
				...(canSeeFinance
					? [
							getLoadingMetric('Выручка', BookOpenCheck),
							getLoadingMetric('Прибыль', PiggyBank)
						]
					: []),
				getLoadingMetric('Поступления', Banknote)
			]
	const studentMetrics = summary
		? [getStudentsMetric(summary), getRenewalsMetric(summary)]
		: [
				getLoadingMetric('Занимаются', UsersRound),
				getLoadingMetric('Продления', RefreshCw)
			]
	// Без финансов карточек всего три — они помещаются в один ряд
	const rows =
		moneyMetrics.length > 1
			? [
					{
						metrics: moneyMetrics,
						className: 'grid gap-3 lg:grid-cols-3'
					},
					{
						metrics: studentMetrics,
						className: 'grid gap-3 sm:grid-cols-2'
					}
				]
			: [
					{
						metrics: [...moneyMetrics, ...studentMetrics],
						className: 'grid gap-3 lg:grid-cols-3'
					}
				]

	return (
		<section className='flex flex-col gap-3'>
			{rows.map(row => (
				<div key={row.metrics[0].label} className={row.className}>
					{row.metrics.map(metric => (
						<MetricCard key={metric.label} metric={metric} />
					))}
				</div>
			))}
			{summary?.finance ? (
				<p className='text-xs leading-5 text-[#66715F]'>
					Выручка считается по проведённым в месяце занятиям: цена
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
