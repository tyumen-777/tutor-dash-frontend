'use client'

import { CalendarX2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { schoolNow } from '@/lib/school-time'

import { useEndScheduleRule } from './api/use-schedule'
import { getScheduleErrorMessage, getWeekdayLabel } from './schedule-format'
import { parseApiError } from '@/api/errors'
import type { ScheduleRuleResponse } from '@/api/generated/models'
import { useSchoolTimezone } from '@/features/auth/api/use-organization-role'

/** Stops a weekly lesson from a date. Mount it only while open. */
export function EndScheduleDialog({
	rule,
	onClose
}: {
	rule: ScheduleRuleResponse
	onClose: () => void
}) {
	const timezone = useSchoolTimezone()
	const [today] = useState(() => schoolNow(timezone).format('YYYY-MM-DD'))
	const [from, setFrom] = useState(today)
	const endRule = useEndScheduleRule()

	function handleSubmit() {
		endRule.mutate(
			{ id: rule.id, data: { from } },
			{
				onSuccess: () => {
					toast.success('Занятия убраны из расписания')
					onClose()
				}
			}
		)
	}

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader className='pr-8'>
					<div className='flex items-start gap-3'>
						<div className='bg-destructive/10 text-destructive flex size-9 shrink-0 items-center justify-center rounded-lg'>
							<CalendarX2 aria-hidden='true' />
						</div>
						<div className='flex min-w-0 flex-col gap-1'>
							<DialogTitle>Убрать из расписания?</DialogTitle>
							<DialogDescription>
								{getWeekdayLabel(rule.weekday)},{' '}
								{rule.startTime}, {rule.teacher.fullName}.
								Занятия начиная с выбранной даты исчезнут из
								календаря. Прошедшие и перенесённые вручную
								останутся.
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				<Field>
					<FieldLabel htmlFor='end-schedule-from'>
						Убрать начиная с
					</FieldLabel>
					<Input
						id='end-schedule-from'
						type='date'
						min={today}
						value={from}
						className='h-10'
						onChange={event => setFrom(event.target.value)}
					/>
				</Field>

				{endRule.error ? (
					<p role='alert' className='text-destructive text-sm'>
						{getScheduleErrorMessage(parseApiError(endRule.error))}
					</p>
				) : null}

				<DialogFooter>
					<Button type='button' variant='outline' onClick={onClose}>
						Не убирать
					</Button>
					<Button
						type='button'
						variant='destructive'
						disabled={endRule.isPending || from < today}
						onClick={handleSubmit}
					>
						{endRule.isPending ? 'Сохранение…' : 'Убрать'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
