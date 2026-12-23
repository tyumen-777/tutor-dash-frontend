'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { Check, Copy, Link2, Send, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'

import { SectionCard } from '@/components/profile/profile-cards'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

import {
	useCreateTelegramInvite,
	useDeleteTelegramLink,
	useStudentTelegram,
	useUpdateTelegramLink
} from './api/use-student-telegram'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	parseApiError
} from '@/api/errors'
import type {
	StudentResponse,
	StudentTelegramInviteResponse,
	StudentTelegramLink
} from '@/api/generated/models'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'

// Кого подключают по ссылке: от этого зависит, что придёт в чат
const RECIPIENTS = [
	{
		value: 'student',
		label: 'Ученик',
		hint: 'Напоминания о занятиях',
		notifyAttendance: false,
		notifyReminders: true
	},
	{
		value: 'parent',
		label: 'Родитель',
		hint: 'Посещение и остаток абонемента',
		notifyAttendance: true,
		notifyReminders: false
	},
	{
		value: 'adult',
		label: 'Взрослый ученик',
		hint: 'Напоминания, посещение и остаток абонемента',
		notifyAttendance: true,
		notifyReminders: true
	}
] as const

type Recipient = (typeof RECIPIENTS)[number]

function getErrorMessage(error: unknown) {
	const apiError = parseApiError(error)

	if (apiError.status === 503) return 'Telegram-бот не настроен на сервере'
	if (apiError.status === 400) return 'Ученик в архиве'

	return getCommonErrorMessage(apiError) ?? UNKNOWN_ERROR_MESSAGE
}

function formatLinkName(link: StudentTelegramLink) {
	if (link.displayName && link.username) {
		return `${link.displayName} (@${link.username})`
	}

	return link.displayName ?? (link.username ? `@${link.username}` : 'Чат')
}

function InviteLink({
	invite,
	recipient
}: {
	invite: StudentTelegramInviteResponse
	recipient: Recipient
}) {
	const [copied, setCopied] = useState(false)

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(invite.url)
			setCopied(true)
			toast.success('Ссылка скопирована')
			setTimeout(() => setCopied(false), 2000)
		} catch {
			toast.error('Не удалось скопировать ссылку')
		}
	}

	return (
		<div className='grid grid-cols-1 gap-2 rounded-md border border-[#D8DED2] bg-[#F6F8F4] p-3'>
			<p className='text-sm leading-5 text-[#3D453D]'>
				Ссылка для получателя «{recipient.label}». Нужно открыть её и
				нажать «Старт» в Telegram. Ссылка одноразовая, действует до{' '}
				{dayjs(invite.expiresAt).locale('ru').format('D MMMM, HH:mm')}.
			</p>
			<div className='flex gap-2'>
				<Input
					readOnly
					value={invite.url}
					aria-label='Ссылка подключения'
					onFocus={event => event.target.select()}
					className='h-8 min-w-0 font-mono text-xs'
				/>
				<Button type='button' size='sm' onClick={handleCopy}>
					{copied ? (
						<Check className='size-4' aria-hidden />
					) : (
						<Copy className='size-4' aria-hidden />
					)}
					Копировать
				</Button>
			</div>
		</div>
	)
}

function LinkRow({
	link,
	studentId
}: {
	link: StudentTelegramLink
	studentId: string
}) {
	const updateLink = useUpdateTelegramLink(studentId)
	const deleteLink = useDeleteTelegramLink(studentId)
	const name = formatLinkName(link)
	const isPending = updateLink.isPending || deleteLink.isPending

	function handleUpdate(
		change: Partial<
			Pick<StudentTelegramLink, 'notifyAttendance' | 'notifyReminders'>
		>
	) {
		const data = {
			notifyAttendance: link.notifyAttendance,
			notifyReminders: link.notifyReminders,
			...change
		}

		if (!data.notifyAttendance && !data.notifyReminders) {
			toast.error(
				'Оставьте хотя бы одно уведомление или отключите чат крестиком'
			)
			return
		}

		updateLink.mutate(
			{ id: studentId, linkId: link.id, data },
			{ onError: error => toast.error(getErrorMessage(error)) }
		)
	}

	function handleDelete() {
		deleteLink.mutate(
			{ id: studentId, linkId: link.id },
			{
				onSuccess: () => toast.success('Чат отключён'),
				onError: error => toast.error(getErrorMessage(error))
			}
		)
	}

	return (
		<li className='grid grid-cols-1 gap-2 rounded-md border border-[#D8DED2] p-3'>
			<div className='flex items-center gap-2'>
				<Badge variant='success'>Подключён</Badge>
				<span
					title={name}
					className='min-w-0 flex-1 truncate text-sm text-[#101319]'
				>
					{name}
				</span>
				<Button
					type='button'
					size='icon-sm'
					variant='ghost'
					aria-label={`Отключить ${name}`}
					disabled={isPending}
					onClick={handleDelete}
				>
					<X className='size-4' aria-hidden />
				</Button>
			</div>
			<div className='flex flex-wrap gap-x-4 gap-y-2'>
				<label className='flex items-center gap-2 text-sm text-[#3D453D]'>
					<Checkbox
						checked={link.notifyReminders}
						disabled={isPending}
						onCheckedChange={checked =>
							handleUpdate({ notifyReminders: checked })
						}
					/>
					Напоминания
				</label>
				<label className='flex items-center gap-2 text-sm text-[#3D453D]'>
					<Checkbox
						checked={link.notifyAttendance}
						disabled={isPending}
						onCheckedChange={checked =>
							handleUpdate({ notifyAttendance: checked })
						}
					/>
					Посещение и остаток
				</label>
			</div>
		</li>
	)
}

/**
 * Telegram chats connected to the student's notifications: create a one-time
 * connect link, choose what each chat receives, disconnect. Managers only.
 */
export function StudentTelegramCard({ student }: { student: StudentResponse }) {
	const { data, isPending, isError } = useStudentTelegram(student.id)
	const createInvite = useCreateTelegramInvite()
	const settings = useOrganizationSettings().data
	const [recipient, setRecipient] = useState<Recipient>(RECIPIENTS[0])
	const remindersOff =
		settings !== undefined && settings.lessonReminderMinutes.length === 0
	const isArchived = student.status === 'ARCHIVED'

	function handleCreateInvite() {
		createInvite.mutate(
			{
				id: student.id,
				data: {
					notifyAttendance: recipient.notifyAttendance,
					notifyReminders: recipient.notifyReminders
				}
			},
			{ onError: error => toast.error(getErrorMessage(error)) }
		)
	}

	function handleRecipientChange(value: string | null) {
		const next = RECIPIENTS.find(item => item.value === value)

		if (!next) return

		setRecipient(next)
		// Показанная ссылка создана для другого получателя
		createInvite.reset()
	}

	return (
		<SectionCard
			title='Telegram-уведомления'
			description='Бот напоминает о занятиях, сообщает о посещении и остатке абонемента.'
			icon={Send}
		>
			{isPending ? (
				<Skeleton className='h-20 w-full rounded-md' />
			) : isError || !data ? (
				<p className='text-sm leading-5 text-[#5D665B]'>
					Не удалось загрузить подключения.
				</p>
			) : !data.botEnabled ? (
				<p className='text-sm leading-5 text-[#5D665B]'>
					Telegram-бот не настроен на сервере.
				</p>
			) : (
				<div className='grid grid-cols-1 gap-3'>
					{data.links.length ? (
						<ul className='grid grid-cols-1 gap-2'>
							{data.links.map(link => (
								<LinkRow
									key={link.id}
									link={link}
									studentId={student.id}
								/>
							))}
						</ul>
					) : (
						<p className='text-sm leading-5 text-[#5D665B]'>
							Пока никто не подключён.
						</p>
					)}

					{remindersOff ? (
						<p className='text-sm leading-5 text-[#5D665B]'>
							Напоминания о занятиях сейчас не отправляются.{' '}
							<Link
								href='/settings/school'
								className='text-[#1F5A3D] underline underline-offset-2'
							>
								Включить в настройках школы
							</Link>
						</p>
					) : null}

					{isArchived ? null : (
						<div className='grid grid-cols-1 gap-2'>
							<span
								id='telegram-recipient-label'
								className='text-sm font-medium text-[#101319]'
							>
								Кого подключить
							</span>
							<div className='flex flex-wrap items-center gap-2'>
								<Select
									items={RECIPIENTS}
									value={recipient.value}
									onValueChange={handleRecipientChange}
								>
									<SelectTrigger
										aria-labelledby='telegram-recipient-label'
										className='w-44'
									>
										<SelectValue />
									</SelectTrigger>
									<SelectContent alignItemWithTrigger={false}>
										<SelectGroup>
											{RECIPIENTS.map(item => (
												<SelectItem
													key={item.value}
													value={item.value}
												>
													{item.label}
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
								<Button
									type='button'
									size='sm'
									variant='outline'
									disabled={createInvite.isPending}
									onClick={handleCreateInvite}
								>
									<Link2 className='size-4' aria-hidden />
									{createInvite.data
										? 'Новая ссылка'
										: 'Создать ссылку'}
								</Button>
							</div>
							<p className='text-sm leading-5 text-[#5D665B]'>
								Будет приходить: {recipient.hint.toLowerCase()}.
							</p>
						</div>
					)}

					{createInvite.data ? (
						<InviteLink
							key={createInvite.data.url}
							invite={createInvite.data}
							recipient={recipient}
						/>
					) : null}
				</div>
			)}
		</SectionCard>
	)
}
