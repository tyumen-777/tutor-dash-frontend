'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { Mail, MailCheck, MailX, RotateCw } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type { EmailDelivery } from '@/api/generated/models'

/** Poll while the invitation email is still waiting in the queue. */
export const EMAIL_POLL_INTERVAL_MS = 5_000

export function isEmailPending(delivery: EmailDelivery | undefined) {
	return delivery?.status === 'PENDING'
}

export function getResendErrorMessage(error: unknown) {
	const apiError = parseApiError(error)
	const common = getCommonErrorMessage(apiError)

	if (common) return common

	if (apiError.status === 429) {
		return 'Письмо уже отправлено недавно — повторите через минуту'
	}
	if (apiError.status === 409 || apiError.status === 410) {
		return 'Приглашение уже недействительно'
	}

	return UNKNOWN_ERROR_MESSAGE
}

/** One line about the latest invitation email. */
export function EmailDeliveryStatus({
	delivery,
	className
}: {
	delivery: EmailDelivery | undefined
	className?: string
}) {
	if (!delivery || delivery.status === 'CANCELED') return null

	const {
		icon: Icon,
		text,
		tone
	} = delivery.status === 'SENT'
		? {
				icon: MailCheck,
				text: `Письмо отправлено ${dayjs(delivery.sentAt)
					.locale('ru')
					.format('D MMMM в HH:mm')}`,
				tone: 'text-[#1F5A3D]'
			}
		: delivery.status === 'FAILED'
			? {
					icon: MailX,
					text: 'Письмо не удалось отправить — отправьте ещё раз или скопируйте ссылку',
					tone: 'text-destructive'
				}
			: {
					icon: Mail,
					text: 'Письмо отправляется…',
					tone: 'text-muted-foreground'
				}

	return (
		<p className={cn('flex items-start gap-1.5 text-sm', tone, className)}>
			<Icon className='mt-0.5 size-4 shrink-0' aria-hidden />
			<span>{text}</span>
		</p>
	)
}

export function ResendEmailButton({
	onClick,
	isPending
}: {
	onClick: () => void
	isPending: boolean
}) {
	return (
		<Button
			type='button'
			size='sm'
			variant='outline'
			disabled={isPending}
			onClick={onClick}
		>
			<RotateCw className='size-4' aria-hidden />
			{isPending ? 'Отправляем…' : 'Отправить письмо ещё раз'}
		</Button>
	)
}
