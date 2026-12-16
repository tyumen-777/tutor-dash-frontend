'use client'

import { Undo2 } from 'lucide-react'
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

import { formatMoney } from '@/lib/format-money'

import { useCancelRefund } from './api/use-payment-mutations'
import { formatLessons } from './payment-options'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type {
	PaymentRefundResponse,
	PaymentResponse
} from '@/api/generated/models'
import { formatDate } from '@/features/expenses/format'
import { getStudentFullName } from '@/features/students/format'

function getErrorMessage(error: unknown) {
	const apiError = parseApiError(error)

	return (
		getCommonErrorMessage(apiError) ??
		(apiError.status === 409 || apiError.status === 404
			? 'Возврат уже отменён. Обновите страницу.'
			: UNKNOWN_ERROR_MESSAGE)
	)
}

export function CancelRefundDialog({
	payment,
	refund,
	onClose
}: {
	payment: PaymentResponse
	refund: PaymentRefundResponse
	onClose: () => void
}) {
	const cancelRefund = useCancelRefund()

	function handleCancel() {
		cancelRefund.mutate(
			{ id: payment.id, refundId: refund.id },
			{
				onSuccess: () => {
					toast.success('Возврат отменён')
					onClose()
				}
			}
		)
	}

	return (
		<Dialog open onOpenChange={open => !open && onClose()}>
			<DialogContent className='sm:max-w-lg'>
				<DialogHeader className='pr-8'>
					<div className='flex items-start gap-3'>
						<div className='bg-destructive/10 text-destructive flex size-9 shrink-0 items-center justify-center rounded-lg'>
							<Undo2 aria-hidden='true' />
						</div>
						<div className='flex min-w-0 flex-col gap-1'>
							<DialogTitle>Отменить возврат?</DialogTitle>
							<DialogDescription>
								{getStudentFullName(payment.student)},{' '}
								{formatMoney(refund.amount, payment.currency)}{' '}
								от {formatDate(refund.refundedOn)}. Если возврат
								оформлен по ошибке, занятия вернутся на баланс
								ученика ({formatLessons(refund.lessonsCount)}),
								а сумма снова войдёт в поступления. Занятия в
								долг погасятся из них сразу.
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{cancelRefund.error ? (
					<p role='alert' className='text-destructive text-sm'>
						{getErrorMessage(cancelRefund.error)}
					</p>
				) : null}

				<DialogFooter>
					<Button type='button' variant='outline' onClick={onClose}>
						Не отменять
					</Button>
					<Button
						type='button'
						variant='destructive'
						disabled={cancelRefund.isPending}
						onClick={handleCancel}
					>
						{cancelRefund.isPending
							? 'Отмена…'
							: 'Отменить возврат'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
