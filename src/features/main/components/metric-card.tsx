import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { cn } from '@/lib/utils'

export type Metric = {
	label: string
	value: string
	detail: string
	delta?: string | null
	trend?: 'up' | 'down' | null
	tone: 'good' | 'warning' | 'danger'
}

export function MetricCard({ metric }: { metric: Metric }) {
	const isDanger = metric.tone === 'danger'
	const isWarning = metric.tone === 'warning'

	return (
		<Card className='rounded-lg border-[#DDE4D8] bg-white shadow-none'>
			<CardHeader className='gap-1'>
				<CardDescription className='text-sm font-medium text-[#66715F]'>
					{metric.label}
				</CardDescription>
				{/* Без значка тон показывает сама цифра: красная — убыток */}
				<CardTitle
					className={cn(
						'text-2xl leading-none font-semibold tracking-normal sm:text-3xl xl:text-2xl 2xl:text-3xl',
						isDanger ? 'text-[#A33D32]' : 'text-[#101319]'
					)}
				>
					{metric.value}
				</CardTitle>
			</CardHeader>
			<CardContent className='flex items-center justify-between gap-3'>
				<p className='min-w-0 text-sm leading-5 text-[#66715F]'>
					{metric.detail}
				</p>
				{metric.delta ? (
					<Badge
						variant={
							isDanger
								? 'destructive'
								: isWarning
									? 'warning'
									: 'success'
						}
						className='shrink-0'
					>
						{metric.trend === 'down' ? (
							<ArrowDownRight aria-hidden='true' />
						) : (
							<ArrowUpRight aria-hidden='true' />
						)}
						{metric.delta}
					</Badge>
				) : null}
			</CardContent>
		</Card>
	)
}
