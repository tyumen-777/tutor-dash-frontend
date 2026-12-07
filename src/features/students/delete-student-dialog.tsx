'use client'

import { Trash2 } from 'lucide-react'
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

import { useDeleteStudent } from './api/use-student-archive'
import { getStudentFullName } from './format'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type { StudentResponse } from '@/api/generated/models'

/**
 * Removes a student card created by mistake. The server refuses (409) once the
 * student has lessons, packages or payments: such a student goes to the
 * archive instead.
 */
export function DeleteStudentDialog({
	student,
	open,
	onOpenChange,
	onArchiveRequest,
	onDeleted
}: {
	student: StudentResponse
	open: boolean
	onOpenChange: (open: boolean) => void
	onArchiveRequest: () => void
	onDeleted?: () => void
}) {
	const deleteStudent = useDeleteStudent()
	const fullName = getStudentFullName(student)
	const apiError = deleteStudent.error
		? parseApiError(deleteStudent.error)
		: null
	const hasHistory = apiError?.status === 409
	const canArchive = student.status !== 'ARCHIVED'

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)

		if (!nextOpen) deleteStudent.reset()
	}

	function handleDelete() {
		deleteStudent.mutate(
			{ id: student.id },
			{
				onSuccess: () => {
					toast.success(`«${fullName}» удалён`)
					handleOpenChange(false)
					onDeleted?.()
				},
				onError: error => {
					// Already deleted elsewhere: nothing left to do here.
					if (parseApiError(error).status === 404) {
						toast.info('Ученик уже удалён')
						handleOpenChange(false)
						onDeleted?.()
					}
				}
			}
		)
	}

	function handleArchive() {
		handleOpenChange(false)
		onArchiveRequest()
	}

	const errorMessage = !apiError
		? null
		: hasHistory
			? 'У ученика уже есть занятия, абонементы или оплаты, удалить его нельзя.'
			: (getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className='sm:max-w-lg'>
				<DialogHeader className='pr-8'>
					<div className='flex items-start gap-3'>
						<div className='bg-destructive/10 text-destructive flex size-9 shrink-0 items-center justify-center rounded-lg'>
							<Trash2 aria-hidden='true' />
						</div>
						<div className='flex min-w-0 flex-col gap-1'>
							<DialogTitle>
								Удалить «{fullName}» безвозвратно?
							</DialogTitle>
							<DialogDescription>
								Используйте удаление, только если ученика
								добавили по ошибке. Удалить можно, пока у него
								нет занятий, абонементов и оплат. Если ученик
								закончил обучение, переведите его в архив.
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{errorMessage ? (
					<p role='alert' className='text-destructive text-sm'>
						{errorMessage}
					</p>
				) : null}

				<DialogFooter>
					<Button
						type='button'
						variant='outline'
						onClick={() => handleOpenChange(false)}
					>
						Отмена
					</Button>
					{hasHistory && canArchive ? (
						<Button type='button' onClick={handleArchive}>
							Перевести в архив
						</Button>
					) : null}
					{hasHistory ? null : (
						<Button
							type='button'
							variant='destructive'
							disabled={deleteStudent.isPending}
							onClick={handleDelete}
						>
							{deleteStudent.isPending ? 'Удаление…' : 'Удалить'}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
