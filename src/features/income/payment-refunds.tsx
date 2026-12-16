'use client'

import { Badge } from '@/components/ui/badge'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { formatMoney } from '@/lib/format-money'

import { CancelRefundDialog } from './cancel-refund-dialog'
import {
	PAYMENT_STATUS_BADGE_VARIANTS,
	PAYMENT_STATUS_LABELS
} from './payment-options'
import { RefundDialog } from './refund-dialog'
import { canRefund } from './refund-form-schema'
import type {
	PaymentRefundResponse,
	PaymentResponse
} from '@/api/generated/models'
import { formatDate } from '@/features/expenses/format'

export type RefundDialogState =
	// Без ученика его выбирают в самом окне
	| {
			type: 'refund'
			student?: PaymentResponse['student']
			paymentId?: string
	  }
	| {
			type: 'cancel-refund'
			payment: PaymentResponse
			refund: PaymentRefundResponse
	  }

/** Есть ли в меню оплаты действия с возвратами. */
export function hasRefundActions(payment: PaymentResponse) {
	return canRefund(payment) || payment.refunds.length > 0
}

/** A refunded payment stays completed, so the badge also looks at refunds. */
export function PaymentStatusBadge({ payment }: { payment: PaymentResponse }) {
	if (payment.refunds.length > 0) {
		return (
			<Badge variant='warning'>
				{Number(payment.refundedAmount) >= Number(payment.amount)
					? 'Возвращена'
					: 'Частичный возврат'}
			</Badge>
		)
	}

	return (
		<Badge variant={PAYMENT_STATUS_BADGE_VARIANTS[payment.status]}>
			{PAYMENT_STATUS_LABELS[payment.status]}
		</Badge>
	)
}

export function RefundNote({ payment }: { payment: PaymentResponse }) {
	if (payment.refunds.length === 0) return null

	return (
		<span className='text-muted-foreground block text-xs font-normal'>
			возвращено {formatMoney(payment.refundedAmount, payment.currency)}
		</span>
	)
}

export function RefundedLessonsNote({ payment }: { payment: PaymentResponse }) {
	if (payment.refunds.length === 0) return null

	return (
		<span className='text-muted-foreground block text-xs font-normal'>
			возвращено {payment.refundedLessonsCount}
		</span>
	)
}

export function RefundMenuItems({
	payment,
	onSelect
}: {
	payment: PaymentResponse
	onSelect: (state: RefundDialogState) => void
}) {
	return (
		<>
			{canRefund(payment) ? (
				<DropdownMenuItem
					onClick={() =>
						onSelect({
							type: 'refund',
							student: payment.student,
							paymentId: payment.id
						})
					}
				>
					Вернуть деньги
				</DropdownMenuItem>
			) : null}
			{payment.refunds.map(refund => (
				<DropdownMenuItem
					key={refund.id}
					variant='destructive'
					onClick={() =>
						onSelect({ type: 'cancel-refund', payment, refund })
					}
				>
					{payment.refunds.length > 1
						? `Отменить возврат ${formatMoney(refund.amount, payment.currency)} от ${formatDate(refund.refundedOn)}`
						: 'Отменить возврат'}
				</DropdownMenuItem>
			))}
		</>
	)
}

export function RefundDialogs({
	state,
	onClose
}: {
	state: RefundDialogState | null
	onClose: () => void
}) {
	if (state?.type === 'refund') {
		return (
			<RefundDialog
				student={state.student}
				paymentId={state.paymentId}
				onClose={onClose}
			/>
		)
	}

	if (state?.type === 'cancel-refund') {
		return (
			<CancelRefundDialog
				payment={state.payment}
				refund={state.refund}
				onClose={onClose}
			/>
		)
	}

	return null
}
