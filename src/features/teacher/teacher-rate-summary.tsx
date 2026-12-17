'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'

import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type { TeacherRate, TeacherResponse } from '@/api/generated/models'
import { useCanManageTeachers } from '@/features/auth/api/use-organization-role'
import {
	useDeleteTeacherRate,
	useTeacherRates
} from '@/features/teachers/api/use-teacher-rates'
import { formatDate, formatHourlyRate } from '@/features/teachers/format'
import { TeacherRateDialog } from '@/features/teachers/teacher-rate-dialog'

/**
 * Current rate on the dark side of the profile header, with upcoming rates
 * (which can be called off) and the history of past ones.
 */
export function TeacherRateSummary({ teacher }: { teacher: TeacherResponse }) {
	const canManage = useCanManageTeachers()
	const { data } = useTeacherRates(teacher.id)
	const deleteRate = useDeleteTeacherRate()
	const [dialogOpen, setDialogOpen] = useState(false)
	const rates = data?.items ?? []
	// Единственная ставка нового преподавателя уже показана как текущая
	const upcoming =
		rates.length > 1
			? rates.filter(rate => rate.status === 'UPCOMING').reverse()
			: []
	const past = rates.filter(rate => rate.status !== 'UPCOMING')

	function handleDelete(rate: TeacherRate) {
		deleteRate.mutate(
			{ id: teacher.id, rateId: rate.id },
			{
				onSuccess: () =>
					toast.success(
						`Ставка с ${formatDate(rate.effectiveFrom)} отменена`
					),
				onError: error => {
					const apiError = parseApiError(error)

					toast.error(
						apiError.status === 409
							? 'Ставка уже действует, отменить её нельзя'
							: (getCommonErrorMessage(apiError) ??
									UNKNOWN_ERROR_MESSAGE)
					)
				}
			}
		)
	}

	return (
		<div>
			<p className='text-sm leading-5 text-white/60'>Ставка</p>
			<p className='mt-1 text-sm leading-5 font-medium text-white'>
				{formatHourlyRate(teacher.hourlyRate)}
			</p>

			{upcoming.map(rate => (
				<div
					key={rate.id}
					className='mt-1 flex items-center gap-1 text-sm leading-5 text-white/80'
				>
					<span>
						с {formatDate(rate.effectiveFrom)} —{' '}
						{formatHourlyRate(rate.hourlyRate)}
					</span>
					{canManage ? (
						<Button
							variant='ghost'
							size='icon-sm'
							className='text-white/60 hover:bg-white/10 hover:text-white'
							disabled={deleteRate.isPending}
							onClick={() => handleDelete(rate)}
						>
							<Trash2 aria-hidden='true' />
							<span className='sr-only'>
								Отменить ставку с{' '}
								{formatDate(rate.effectiveFrom)}
							</span>
						</Button>
					) : null}
				</div>
			))}

			{past.length > 1 ? (
				<details className='mt-2 text-sm leading-5 text-white/70'>
					<summary className='cursor-pointer hover:text-white'>
						История ставок
					</summary>
					<ul className='mt-1 space-y-1'>
						{past.map(rate => (
							<li key={rate.id}>
								с {formatDate(rate.effectiveFrom)} —{' '}
								{formatHourlyRate(rate.hourlyRate)}
							</li>
						))}
					</ul>
				</details>
			) : null}

			{canManage ? (
				<>
					<Button
						variant='outline'
						size='sm'
						className='mt-3 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white'
						onClick={() => setDialogOpen(true)}
					>
						Изменить ставку
					</Button>
					<TeacherRateDialog
						teacher={teacher}
						open={dialogOpen}
						onOpenChange={setDialogOpen}
					/>
				</>
			) : null}
		</div>
	)
}
