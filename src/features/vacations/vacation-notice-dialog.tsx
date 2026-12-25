'use client'

import { Send } from 'lucide-react'
import Link from 'next/link'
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
import { Skeleton } from '@/components/ui/skeleton'

import {
	useSendVacationNotice,
	useVacationNoticePreview
} from './api/use-vacations'
import {
	formatStudentsDative,
	formatVacationDays,
	getVacationErrorMessage,
	getVacationName
} from './vacation-format'
import { hasMessage, parseApiError } from '@/api/errors'
import type {
	VacationNoticePreviewResponse,
	VacationResponse
} from '@/api/generated/models'

const NO_BOT_MESSAGE = 'Telegram-бот не подключён, отправить нельзя.'

function getSummary(
	{
		botEnabled,
		recipientsCount,
		alreadySentCount
	}: VacationNoticePreviewResponse,
	isSchool: boolean
) {
	if (!botEnabled) return NO_BOT_MESSAGE

	if (recipientsCount > 0) {
		return isSchool
			? `Сообщение придёт ${formatStudentsDative(recipientsCount)}.${alreadySentCount ? ` Уже получили: ${alreadySentCount}.` : ''}`
			: 'Ученик получит это сообщение:'
	}

	return alreadySentCount > 0
		? 'Это сообщение уже отправлено. Если даты изменятся, можно будет отправить новое.'
		: 'Отправить некому: напоминания о занятиях в Telegram не подключены.'
}

/** Tells students about a vacation in Telegram. Mount it only while open. */
export function VacationNoticeDialog({
	vacation,
	onClose
}: {
	vacation: VacationResponse
	onClose: () => void
}) {
	const isSchool = !vacation.studentId
	const { data, isPending, isError } = useVacationNoticePreview(vacation.id)
	const send = useSendVacationNotice()
	const error = send.error ? parseApiError(send.error) : null
	const canSend = Boolean(data?.botEnabled && data.recipientsCount > 0)

	return (
		<Dialog open onOpenChange={open => (open ? undefined : onClose())}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader className='pr-8'>
					<div className='flex items-start gap-3'>
						<div className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg'>
							<Send className='size-4' aria-hidden='true' />
						</div>
						<div className='flex min-w-0 flex-col gap-1'>
							<DialogTitle>Сообщить в Telegram</DialogTitle>
							<DialogDescription>
								{isSchool
									? getVacationName(vacation)
									: 'Каникулы ученика'}
								, {formatVacationDays(vacation)}
							</DialogDescription>
						</div>
					</div>
				</DialogHeader>

				{isPending ? (
					<Skeleton className='h-32' />
				) : isError ? (
					<p role='alert' className='text-destructive text-sm'>
						Не удалось подготовить сообщение. Закройте окно и
						попробуйте ещё раз.
					</p>
				) : (
					<div className='flex min-h-0 flex-col gap-3 text-sm'>
						<p>{getSummary(data, isSchool)}</p>

						{canSend && data.exampleText ? (
							<div className='flex flex-col gap-1'>
								{isSchool ? (
									<p className='text-muted-foreground'>
										Пример. Дни и первое занятие у каждого
										свои:
									</p>
								) : null}
								<p className='bg-muted rounded-lg px-3 py-2 whitespace-pre-line'>
									{data.exampleText}
								</p>
							</div>
						) : null}

						{isSchool && data.withoutTelegram.length ? (
							<details>
								<summary className='cursor-pointer'>
									Без Telegram: {data.withoutTelegram.length}.
									Им нужно написать самим
								</summary>
								<ul className='mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto'>
									{data.withoutTelegram.map(student => (
										<li key={student.id}>
											<Link
												href={`/student/${student.id}`}
												className='underline underline-offset-2'
											>
												{student.name}
											</Link>
										</li>
									))}
								</ul>
							</details>
						) : null}
					</div>
				)}

				{error ? (
					<p role='alert' className='text-destructive text-sm'>
						{hasMessage(error, 'not configured')
							? NO_BOT_MESSAGE
							: getVacationErrorMessage(error)}
					</p>
				) : null}

				<DialogFooter>
					<Button type='button' variant='outline' onClick={onClose}>
						{canSend ? 'Не отправлять' : 'Закрыть'}
					</Button>
					{canSend ? (
						<Button
							type='button'
							disabled={send.isPending}
							onClick={() =>
								send.mutate(
									{ id: vacation.id },
									{
										onSuccess: ({ recipientsCount }) => {
											toast.success(
												recipientsCount
													? `Сообщение отправляется ${formatStudentsDative(recipientsCount)}`
													: 'Это сообщение уже отправлено'
											)
											onClose()
										}
									}
								)
							}
						>
							<Send data-icon='inline-start' />
							{send.isPending ? 'Отправка…' : 'Отправить'}
						</Button>
					) : null}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}
