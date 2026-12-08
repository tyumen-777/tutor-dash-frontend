'use client'

import { Laptop, LogOut, MonitorSmartphone, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

import {
	useProfileSessions,
	useRevokeOtherSessions,
	useRevokeSession
} from './api/use-profile'
import { describeUserAgent, isMobileUserAgent } from './user-display'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type { ProfileSession } from '@/api/generated/models'

const signedInFormat = new Intl.DateTimeFormat('ru-RU', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit'
})

function showError(error: unknown) {
	const apiError = parseApiError(error)

	// Сеанс уже завершён (например, на другом устройстве) — список обновится
	if (apiError.status === 404) {
		return
	}

	toast.error(getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE)
}

function SessionRow({ session }: { session: ProfileSession }) {
	const revokeSession = useRevokeSession()
	const Icon = isMobileUserAgent(session.userAgent) ? Smartphone : Laptop

	return (
		<li className='flex flex-wrap items-center justify-between gap-3 px-4 py-3'>
			<div className='flex min-w-0 items-center gap-3'>
				<div className='bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-md'>
					<Icon className='size-4' aria-hidden='true' />
				</div>
				<div className='min-w-0'>
					<p className='flex items-center gap-2 truncate font-medium'>
						{describeUserAgent(session.userAgent)}
						{session.current ? (
							<Badge variant='success'>Это устройство</Badge>
						) : null}
					</p>
					<p className='text-muted-foreground truncate text-sm'>
						Вход{' '}
						{signedInFormat.format(new Date(session.createdAt))}
						{session.ipAddress
							? ` · IP ${session.ipAddress}`
							: null}
					</p>
				</div>
			</div>
			{session.current ? null : (
				<Button
					variant='ghost'
					size='sm'
					className='text-muted-foreground hover:text-destructive'
					disabled={revokeSession.isPending}
					onClick={() =>
						revokeSession.mutate(
							{ id: session.id },
							{
								onSuccess: () =>
									toast.success('Сеанс завершён'),
								onError: showError
							}
						)
					}
				>
					<LogOut aria-hidden='true' />
					{revokeSession.isPending ? 'Завершаем…' : 'Завершить'}
				</Button>
			)}
		</li>
	)
}

function RevokeOthersDialog({
	count,
	open,
	onOpenChange
}: {
	count: number
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const revokeOthers = useRevokeOtherSessions()

	function handleConfirm() {
		revokeOthers.mutate(undefined, {
			onSuccess: () => {
				toast.success('Выход на остальных устройствах выполнен')
				onOpenChange(false)
			},
			onError: showError
		})
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader>
					<DialogTitle>Выйти на остальных устройствах?</DialogTitle>
					<DialogDescription>
						Других устройств: {count}. На них придётся войти заново,
						это устройство останется в системе.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						variant='outline'
						onClick={() => onOpenChange(false)}
					>
						Отмена
					</Button>
					<Button
						variant='destructive'
						disabled={revokeOthers.isPending}
						onClick={handleConfirm}
					>
						{revokeOthers.isPending ? 'Выходим…' : 'Выйти'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

export function SessionsCard() {
	const { data: sessions, isPending, isError } = useProfileSessions()
	const [confirmOpen, setConfirmOpen] = useState(false)
	const othersCount = sessions?.filter(item => !item.current).length ?? 0

	return (
		<Card>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<MonitorSmartphone className='size-5' aria-hidden='true' />
					Активные сеансы
				</CardTitle>
				<CardDescription>
					Устройства, на которых выполнен вход в ваш аккаунт. Если
					видите незнакомое — завершите его и смените пароль.
				</CardDescription>
			</CardHeader>
			<CardContent className='flex flex-col gap-4'>
				{sessions ? (
					<>
						<ul className='divide-y rounded-md border'>
							{sessions.map(session => (
								<SessionRow
									key={session.id}
									session={session}
								/>
							))}
						</ul>
						{othersCount > 0 ? (
							<div className='flex justify-end'>
								<Button
									variant='outline'
									onClick={() => setConfirmOpen(true)}
								>
									<LogOut aria-hidden='true' />
									Выйти на остальных устройствах
								</Button>
							</div>
						) : null}
						<RevokeOthersDialog
							count={othersCount}
							open={confirmOpen}
							onOpenChange={setConfirmOpen}
						/>
					</>
				) : isPending ? (
					<div className='flex flex-col gap-2'>
						<Skeleton className='h-14' />
						<Skeleton className='h-14' />
					</div>
				) : isError ? (
					<p role='alert' className='text-destructive text-sm'>
						Не удалось загрузить сеансы. Обновите страницу.
					</p>
				) : null}
			</CardContent>
		</Card>
	)
}
