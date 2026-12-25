'use client'

import { Palmtree, Pencil, Plus, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

import { schoolNow } from '@/lib/school-time'

import { useVacations } from './api/use-vacations'
import { DeleteVacationDialog } from './delete-vacation-dialog'
import { VacationDialog } from './vacation-dialog'
import { formatVacationDays, getVacationName } from './vacation-format'
import { VacationNoticeDialog } from './vacation-notice-dialog'
import type { VacationResponse } from '@/api/generated/models'
import {
	useCanManageSettings,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'

type DialogState =
	| { type: 'create' }
	| { type: 'edit' | 'delete' | 'notice'; vacation: VacationResponse }
	| null

/** Vacations of the whole school. */
export function VacationsPage() {
	const timezone = useSchoolTimezone()
	const canManage = useCanManageSettings()
	const { data, isPending, isError } = useVacations()
	const [dialog, setDialog] = useState<DialogState>(null)
	const today = schoolNow(timezone).format('YYYY-MM-DD')
	const items = data?.items ?? []
	const upcoming = items.filter(item => item.dateTo >= today)
	const past = items.filter(item => item.dateTo < today).reverse()

	return (
		<div className='container mx-auto flex max-w-3xl flex-col gap-6 py-10'>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
				<div className='space-y-1'>
					<h1 className='text-2xl font-semibold'>Каникулы</h1>
					<p className='text-muted-foreground text-sm'>
						Дни, когда вся школа не занимается.
						{canManage
							? ''
							: ' Добавлять их могут владелец и администратор.'}
					</p>
				</div>
				{canManage ? (
					<Button
						size='lg'
						onClick={() => setDialog({ type: 'create' })}
					>
						<Plus data-icon='inline-start' />
						Добавить
					</Button>
				) : null}
			</div>

			<Card>
				<CardHeader>
					<CardTitle className='flex items-center gap-2'>
						<Palmtree className='size-5' aria-hidden='true' />
						Ближайшие каникулы
					</CardTitle>
					<CardDescription>
						Если кто-то выходит позже остальных, добавьте каникулы в
						карточке ученика. Разовое занятие в каникулы можно
						поставить в календаре.
					</CardDescription>
				</CardHeader>
				<CardContent>
					{isPending ? (
						<Skeleton className='h-14' />
					) : isError ? (
						<p role='alert' className='text-destructive text-sm'>
							Не удалось загрузить каникулы. Обновите страницу или
							попробуйте позже.
						</p>
					) : upcoming.length ? (
						<ul className='divide-y'>
							{upcoming.map(vacation => {
								const name = getVacationName(vacation)

								return (
									<li
										key={vacation.id}
										className='flex items-center gap-2 py-3 first:pt-0 last:pb-0'
									>
										<div className='min-w-0 flex-1'>
											<p className='flex flex-wrap items-center gap-2 font-medium'>
												<span className='min-w-0 break-words'>
													{name}
												</span>
												{vacation.dateFrom <= today ? (
													<Badge variant='secondary'>
														Идут сейчас
													</Badge>
												) : null}
											</p>
											<p className='text-muted-foreground text-sm'>
												{formatVacationDays(vacation)}
											</p>
										</div>
										{canManage ? (
											<>
												<Button
													variant='outline'
													size='sm'
													title='Сообщить ученикам в Telegram'
													aria-label={`Сообщить в Telegram: ${name}`}
													onClick={() =>
														setDialog({
															type: 'notice',
															vacation
														})
													}
												>
													<Send data-icon='inline-start' />
													Сообщить
												</Button>
												<Button
													variant='ghost'
													size='icon'
													aria-label={`Изменить: ${name}`}
													onClick={() =>
														setDialog({
															type: 'edit',
															vacation
														})
													}
												>
													<Pencil aria-hidden />
												</Button>
												<Button
													variant='ghost'
													size='icon'
													aria-label={`Удалить: ${name}`}
													onClick={() =>
														setDialog({
															type: 'delete',
															vacation
														})
													}
												>
													<Trash2 aria-hidden />
												</Button>
											</>
										) : null}
									</li>
								)
							})}
						</ul>
					) : (
						<p className='text-muted-foreground text-sm'>
							Каникул пока нет.
						</p>
					)}
				</CardContent>
			</Card>

			{past.length ? (
				<section className='text-muted-foreground text-sm'>
					<h2 className='mb-2 font-medium'>Прошедшие</h2>
					<ul className='flex flex-col gap-1'>
						{past.map(vacation => (
							<li key={vacation.id}>
								{getVacationName(vacation)},{' '}
								{formatVacationDays(vacation)}
							</li>
						))}
					</ul>
				</section>
			) : null}

			{dialog?.type === 'create' ? (
				<VacationDialog onClose={() => setDialog(null)} />
			) : null}
			{dialog?.type === 'edit' ? (
				<VacationDialog
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'notice' ? (
				<VacationNoticeDialog
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog?.type === 'delete' ? (
				<DeleteVacationDialog
					vacation={dialog.vacation}
					onClose={() => setDialog(null)}
				/>
			) : null}
		</div>
	)
}
