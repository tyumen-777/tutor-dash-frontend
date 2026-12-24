'use client'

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

import { useDeleteVacation } from './api/use-vacations'
import {
	formatVacationDays,
	getVacationErrorMessage,
	getVacationName
} from './vacation-format'
import { parseApiError } from '@/api/errors'
import type { VacationResponse } from '@/api/generated/models'

/** Mount it only while open. */
export function DeleteVacationDialog({
	vacation,
	onClose
}: {
	vacation: VacationResponse
	onClose: () => void
}) {
	const deleteVacation = useDeleteVacation()

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader>
					<DialogTitle>Удалить каникулы?</DialogTitle>
					<DialogDescription>
						{getVacationName(vacation)},{' '}
						{formatVacationDays(vacation)}. Будущие занятия вернутся
						в календарь по расписанию. Разовые, отменённые вместе с
						каникулами, останутся отменёнными.
					</DialogDescription>
				</DialogHeader>

				{deleteVacation.error ? (
					<p role='alert' className='text-destructive text-sm'>
						{getVacationErrorMessage(
							parseApiError(deleteVacation.error)
						)}
					</p>
				) : null}

				<DialogFooter>
					<Button type='button' variant='outline' onClick={onClose}>
						Не удалять
					</Button>
					<Button
						type='button'
						variant='destructive'
						disabled={deleteVacation.isPending}
						onClick={() =>
							deleteVacation.mutate(
								{ id: vacation.id },
								{
									onSuccess: () => {
										toast.success('Каникулы удалены')
										onClose()
									}
								}
							)
						}
					>
						{deleteVacation.isPending ? 'Удаление…' : 'Удалить'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
