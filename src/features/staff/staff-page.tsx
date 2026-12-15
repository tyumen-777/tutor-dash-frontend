'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import { Check, Copy, MailPlus, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardAction,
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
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
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'

import {
	useCreateStaffInvitation,
	useRemoveStaffMember,
	useResendStaffInvitation,
	useRevokeStaffInvitation,
	useStaffInvitations,
	useStaffMembers
} from './api/use-staff'
import {
	UNKNOWN_ERROR_MESSAGE,
	getCommonErrorMessage,
	hasMessage,
	parseApiError
} from '@/api/errors'
import type {
	StaffInvitationResponse,
	StaffMemberResponse
} from '@/api/generated/models'
import {
	useCanManageSettings,
	useIsOwner
} from '@/features/auth/api/use-organization-role'
import {
	getOrganizationRoleLabel,
	parseOrganizationRoles
} from '@/features/auth/organization-role'
import {
	EmailDeliveryStatus,
	ResendEmailButton,
	getResendErrorMessage
} from '@/features/invite/email-delivery'
import { getInviteUrl } from '@/features/teacher/api/use-teacher-access'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type InvitableRole = 'admin' | 'manager' | 'accountant'

const ROLE_OPTIONS: {
	value: InvitableRole
	label: string
	description: string
}[] = [
	{
		value: 'admin',
		label: 'Администратор',
		description:
			'Полный доступ: ученики, занятия, финансы, настройки школы и приглашение сотрудников. Не может переоткрыть закрытый месяц.'
	},
	{
		value: 'manager',
		label: 'Менеджер',
		description: 'Ведёт учеников и занятия. Финансы видит, но не изменяет.'
	},
	{
		value: 'accountant',
		label: 'Бухгалтер',
		description:
			'Расходы и выплаты преподавателям. Учеников и занятия только просматривает.'
	}
]

function formatDate(value: string, format: string) {
	return dayjs(value).locale('ru').format(format)
}

function getCreateErrorMessage(error: unknown) {
	const apiError = parseApiError(error)
	const common = getCommonErrorMessage(apiError)

	if (common) return common

	if (apiError.status === 400) return 'Укажите корректную почту'
	if (apiError.status === 409) {
		if (hasMessage(apiError, 'already a member')) {
			return 'Этот человек уже работает в школе'
		}
		if (hasMessage(apiError, 'Pending invitation')) {
			return 'На эту почту уже есть действующее приглашение'
		}
	}

	return UNKNOWN_ERROR_MESSAGE
}

function CopyLinkButton({
	invitationId,
	variant = 'outline'
}: {
	invitationId: string
	variant?: 'default' | 'outline'
}) {
	const [copied, setCopied] = useState(false)

	async function handleCopy() {
		try {
			await navigator.clipboard.writeText(getInviteUrl(invitationId))
			setCopied(true)
			toast.success('Ссылка скопирована')
			setTimeout(() => setCopied(false), 2000)
		} catch {
			toast.error('Не удалось скопировать ссылку')
		}
	}

	return (
		<Button type='button' size='sm' variant={variant} onClick={handleCopy}>
			{copied ? (
				<Check className='size-4' aria-hidden />
			) : (
				<Copy className='size-4' aria-hidden />
			)}
			Скопировать ссылку
		</Button>
	)
}

function RoleBadges({ role }: { role: string }) {
	return (
		<div className='flex flex-wrap gap-1'>
			{parseOrganizationRoles(role).map(item => (
				<Badge
					key={item}
					variant={item === 'owner' ? 'default' : 'outline'}
				>
					{getOrganizationRoleLabel(item)}
				</Badge>
			))}
		</div>
	)
}

function InviteDialog({
	open,
	onOpenChange
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const [email, setEmail] = useState('')
	const [role, setRole] = useState<InvitableRole>('admin')
	const [submitted, setSubmitted] = useState(false)
	const [created, setCreated] = useState<{
		id: string
		email: string
		role: string
	} | null>(null)
	const create = useCreateStaffInvitation()
	const trimmed = email.trim()
	const validationError =
		submitted && !EMAIL_PATTERN.test(trimmed)
			? 'Укажите почту, на которую сотрудник будет входить'
			: null
	const requestError = create.error
		? getCreateErrorMessage(create.error)
		: null
	const selectedRole = ROLE_OPTIONS.find(option => option.value === role)

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)

		if (!nextOpen) {
			setEmail('')
			setRole('admin')
			setSubmitted(false)
			setCreated(null)
			create.reset()
		}
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setSubmitted(true)

		if (!EMAIL_PATTERN.test(trimmed)) return

		create.mutate(
			{ data: { email: trimmed, role } },
			{
				onSuccess: invitation =>
					setCreated({
						id: invitation.id,
						email: invitation.email,
						role: invitation.role
					})
			}
		)
	}

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className='sm:max-w-md'>
				{created ? (
					<>
						<DialogHeader>
							<DialogTitle>Приглашение создано</DialogTitle>
							<DialogDescription>
								Мы отправим письмо со ссылкой на {created.email}
								: по ней сотрудник войдёт в школу в роли «
								{getOrganizationRoleLabel(created.role)}».
								Ссылку можно переслать и самим — она действует 7
								дней и работает только для этой почты.
							</DialogDescription>
						</DialogHeader>
						<Input
							readOnly
							value={getInviteUrl(created.id)}
							aria-label='Ссылка-приглашение'
							onFocus={event => event.target.select()}
						/>
						<DialogFooter>
							<Button
								type='button'
								variant='outline'
								onClick={() => handleOpenChange(false)}
							>
								Готово
							</Button>
							<CopyLinkButton
								invitationId={created.id}
								variant='default'
							/>
						</DialogFooter>
					</>
				) : (
					<form
						className='grid gap-4'
						onSubmit={handleSubmit}
						noValidate
					>
						<DialogHeader>
							<DialogTitle>Пригласить сотрудника</DialogTitle>
							<DialogDescription>
								Мы отправим приглашение на почту сотрудника.
								Ссылку из него можно будет скопировать и
								переслать самим.
							</DialogDescription>
						</DialogHeader>
						<Field data-invalid={Boolean(validationError)}>
							<FieldLabel htmlFor='staff-invite-email'>
								Почта для входа
							</FieldLabel>
							<Input
								id='staff-invite-email'
								type='email'
								autoComplete='off'
								value={email}
								onChange={event => setEmail(event.target.value)}
								placeholder='admin@example.com'
								aria-invalid={Boolean(validationError)}
							/>
							<FieldError
								errors={
									validationError
										? [{ message: validationError }]
										: []
								}
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor='staff-invite-role'>
								Роль
							</FieldLabel>
							<Select
								items={ROLE_OPTIONS}
								value={role}
								onValueChange={value => {
									if (value) setRole(value as InvitableRole)
								}}
							>
								<SelectTrigger
									id='staff-invite-role'
									className='w-full'
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent alignItemWithTrigger={false}>
									<SelectGroup>
										{ROLE_OPTIONS.map(option => (
											<SelectItem
												key={option.value}
												value={option.value}
											>
												{option.label}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
							<p className='text-muted-foreground text-sm'>
								{selectedRole?.description} Преподавателей
								приглашают из их карточки.
							</p>
						</Field>
						{requestError ? (
							<p
								role='alert'
								className='text-destructive text-sm'
							>
								{requestError}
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
							<Button type='submit' disabled={create.isPending}>
								{create.isPending
									? 'Создаём…'
									: 'Создать приглашение'}
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	)
}

function RevokeDialog({
	invitation,
	onOpenChange
}: {
	invitation: StaffInvitationResponse | null
	onOpenChange: (open: boolean) => void
}) {
	const revoke = useRevokeStaffInvitation()
	const requestError = revoke.error
		? (getCommonErrorMessage(parseApiError(revoke.error)) ??
			(parseApiError(revoke.error).status === 409
				? 'Приглашение уже принято или отозвано'
				: UNKNOWN_ERROR_MESSAGE))
		: null

	function handleOpenChange(nextOpen: boolean) {
		onOpenChange(nextOpen)
		if (!nextOpen) revoke.reset()
	}

	function handleConfirm() {
		if (!invitation) return

		revoke.mutate(
			{ id: invitation.id },
			{
				onSuccess: () => {
					toast.success('Приглашение отозвано')
					handleOpenChange(false)
				}
			}
		)
	}

	return (
		<Dialog open={invitation !== null} onOpenChange={handleOpenChange}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader>
					<DialogTitle>Отозвать приглашение?</DialogTitle>
					<DialogDescription>
						Ссылка для {invitation?.email} перестанет работать.
					</DialogDescription>
				</DialogHeader>
				{requestError ? (
					<p role='alert' className='text-destructive text-sm'>
						{requestError}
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
					<Button
						type='button'
						variant='destructive'
						disabled={revoke.isPending}
						onClick={handleConfirm}
					>
						Отозвать
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

function ReinviteButton({
	invitation
}: {
	invitation: StaffInvitationResponse
}) {
	const create = useCreateStaffInvitation()

	return (
		<Button
			type='button'
			size='sm'
			variant='outline'
			disabled={create.isPending}
			onClick={() =>
				create.mutate(
					{
						data: {
							email: invitation.email,
							role: invitation.role as InvitableRole
						}
					},
					{
						onSuccess: () =>
							toast.success(
								'Новое приглашение отправлено на почту'
							),
						onError: error =>
							toast.error(getCreateErrorMessage(error))
					}
				)
			}
		>
			Пригласить снова
		</Button>
	)
}

function ResendButton({ invitation }: { invitation: StaffInvitationResponse }) {
	const resend = useResendStaffInvitation()

	return (
		<ResendEmailButton
			isPending={resend.isPending}
			onClick={() =>
				resend.mutate(
					{ id: invitation.id },
					{
						onSuccess: () =>
							toast.success('Письмо поставлено в отправку'),
						onError: error =>
							toast.error(getResendErrorMessage(error))
					}
				)
			}
		/>
	)
}

function RemoveMemberDialog({
	member,
	onOpenChange
}: {
	member: StaffMemberResponse
	onOpenChange: (open: boolean) => void
}) {
	const remove = useRemoveStaffMember(member.teacher?.id)
	const requestError = remove.error
		? (getCommonErrorMessage(parseApiError(remove.error)) ??
			UNKNOWN_ERROR_MESSAGE)
		: null

	function handleConfirm() {
		remove.mutate(
			{ id: member.id },
			{
				onSuccess: () => {
					toast.success(`«${member.name}» больше не в школе`)
					onOpenChange(false)
				},
				onError: error => {
					// Already removed elsewhere: nothing left to do here.
					if (parseApiError(error).status === 404) {
						toast.info('Сотрудник уже удалён')
						onOpenChange(false)
					}
				}
			}
		)
	}

	return (
		<Dialog open onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-md'>
				<DialogHeader>
					<DialogTitle>Удалить «{member.name}» из школы?</DialogTitle>
					<DialogDescription>
						Сотрудник сразу потеряет доступ к школе. Внесённые им
						оплаты, расходы и занятия сохранятся.
						{member.teacher
							? ' Карточка преподавателя, занятия и расписание останутся, закроется только личный кабинет.'
							: ''}{' '}
						Вернуть доступ можно новым приглашением.
					</DialogDescription>
				</DialogHeader>
				{requestError ? (
					<p role='alert' className='text-destructive text-sm'>
						{requestError}
					</p>
				) : null}
				<DialogFooter>
					<Button
						type='button'
						variant='outline'
						onClick={() => onOpenChange(false)}
					>
						Отмена
					</Button>
					<Button
						type='button'
						variant='destructive'
						disabled={remove.isPending}
						onClick={handleConfirm}
					>
						{remove.isPending ? 'Удаление…' : 'Удалить'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

function MembersCard() {
	const [removing, setRemoving] = useState<StaffMemberResponse | null>(null)
	const isOwner = useIsOwner()
	const { data: members, isPending, isError } = useStaffMembers(true)

	return (
		<Card>
			<CardHeader>
				<CardTitle>Сотрудники</CardTitle>
				<CardDescription>
					Все, у кого есть вход в школу.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{isPending ? (
					<Skeleton className='h-32 w-full rounded-md' />
				) : isError || !members ? (
					<p className='text-muted-foreground text-sm'>
						Не удалось загрузить сотрудников.
					</p>
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Сотрудник</TableHead>
								<TableHead>Роль</TableHead>
								<TableHead className='text-right'>
									В школе с
								</TableHead>
								<TableHead className='text-right'>
									<span className='sr-only'>Действия</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{members.map(member => (
								<MemberRow
									key={member.id}
									member={member}
									// Владельца может удалить только другой владелец
									canRemove={
										!member.isCurrentUser &&
										(isOwner ||
											!parseOrganizationRoles(
												member.role
											).includes('owner'))
									}
									onRemove={() => setRemoving(member)}
								/>
							))}
						</TableBody>
					</Table>
				)}
			</CardContent>

			{removing ? (
				<RemoveMemberDialog
					member={removing}
					onOpenChange={open => {
						if (!open) setRemoving(null)
					}}
				/>
			) : null}
		</Card>
	)
}

function MemberRow({
	member,
	canRemove,
	onRemove
}: {
	member: StaffMemberResponse
	canRemove: boolean
	onRemove: () => void
}) {
	return (
		<TableRow>
			<TableCell>
				<div className='font-medium'>
					{member.name}
					{member.isCurrentUser ? (
						<span className='text-muted-foreground font-normal'>
							{' '}
							(вы)
						</span>
					) : null}
				</div>
				<div className='text-muted-foreground text-sm'>
					{member.email}
				</div>
			</TableCell>
			<TableCell>
				<div className='grid gap-1'>
					<RoleBadges role={member.role} />
					{member.teacher ? (
						<Link
							href={`/teacher/${member.teacher.id}`}
							className='text-sm text-[#1F5A3D] underline-offset-4 hover:underline'
						>
							Карточка преподавателя
						</Link>
					) : null}
				</div>
			</TableCell>
			<TableCell className='text-right tabular-nums'>
				{formatDate(member.createdAt, 'D MMM YYYY')}
			</TableCell>
			<TableCell className='text-right'>
				{canRemove ? (
					<Button
						type='button'
						size='sm'
						variant='ghost'
						className='text-destructive'
						aria-label={`Удалить сотрудника ${member.name}`}
						onClick={onRemove}
					>
						Удалить
					</Button>
				) : null}
			</TableCell>
		</TableRow>
	)
}

function InvitationsCard() {
	const [inviteOpen, setInviteOpen] = useState(false)
	const [revoking, setRevoking] = useState<StaffInvitationResponse | null>(
		null
	)
	const { data: invitations, isPending, isError } = useStaffInvitations(true)

	return (
		<Card>
			<CardHeader>
				<CardTitle>Приглашения</CardTitle>
				<CardDescription>
					Приглашения, по которым ещё не вошли.
				</CardDescription>
				<CardAction>
					<Button
						type='button'
						size='sm'
						onClick={() => setInviteOpen(true)}
					>
						<MailPlus className='size-4' aria-hidden />
						Пригласить сотрудника
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent>
				{isPending ? (
					<Skeleton className='h-20 w-full rounded-md' />
				) : isError || !invitations ? (
					<p className='text-muted-foreground text-sm'>
						Не удалось загрузить приглашения.
					</p>
				) : invitations.length === 0 ? (
					<p className='text-muted-foreground text-sm'>
						Нет ожидающих приглашений.
					</p>
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Почта</TableHead>
								<TableHead>Роль</TableHead>
								<TableHead>Срок</TableHead>
								<TableHead className='text-right'>
									<span className='sr-only'>Действия</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{invitations.map(invitation => (
								<TableRow key={invitation.id}>
									<TableCell>
										<div className='font-medium'>
											{invitation.email}
										</div>
										<div className='text-muted-foreground text-sm'>
											Пригласил(а){' '}
											{invitation.inviter.name}
										</div>
										{invitation.expired ? null : (
											<EmailDeliveryStatus
												delivery={invitation.delivery}
												className='mt-1'
											/>
										)}
									</TableCell>
									<TableCell>
										<RoleBadges role={invitation.role} />
									</TableCell>
									<TableCell>
										{invitation.expired ? (
											<Badge variant='warning'>
												Истекло
											</Badge>
										) : (
											<span className='text-sm'>
												до{' '}
												{formatDate(
													invitation.expiresAt,
													'D MMMM, HH:mm'
												)}
											</span>
										)}
									</TableCell>
									<TableCell>
										<div className='flex flex-wrap justify-end gap-2'>
											{invitation.expired ? (
												<ReinviteButton
													invitation={invitation}
												/>
											) : (
												<>
													{invitation.delivery
														?.status ===
													'PENDING' ? null : (
														<ResendButton
															invitation={
																invitation
															}
														/>
													)}
													<CopyLinkButton
														invitationId={
															invitation.id
														}
													/>
												</>
											)}
											<Button
												type='button'
												size='sm'
												variant='ghost'
												className='text-destructive'
												onClick={() =>
													setRevoking(invitation)
												}
											>
												Отозвать
											</Button>
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</CardContent>

			<InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
			<RevokeDialog
				invitation={revoking}
				onOpenChange={open => {
					if (!open) setRevoking(null)
				}}
			/>
		</Card>
	)
}

export function StaffSettingsPage() {
	const canManage = useCanManageSettings()

	return (
		<div className='container mx-auto flex max-w-4xl flex-col gap-6 py-10'>
			<div className='space-y-1'>
				<h1 className='flex items-center gap-2 text-2xl font-semibold'>
					<UsersRound className='size-6' aria-hidden />
					Персонал
				</h1>
				<p className='text-muted-foreground text-sm'>
					Кто работает в школе и с какими правами.
				</p>
			</div>

			{canManage ? (
				<>
					<MembersCard />
					<InvitationsCard />
				</>
			) : (
				<p className='text-muted-foreground text-sm'>
					Раздел доступен владельцу и администратору.
				</p>
			)}
		</div>
	)
}
