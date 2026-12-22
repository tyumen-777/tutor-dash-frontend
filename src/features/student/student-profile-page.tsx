'use client'

import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import {
	Archive,
	ArchiveRestore,
	ArrowLeft,
	CheckCircle2,
	Mail,
	MessageCircle,
	Pencil,
	Phone,
	Plus,
	ReceiptText,
	SearchX,
	Trash2,
	Undo2,
	UserRound,
	UsersRound
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useState } from 'react'

import {
	ContactRow,
	SectionCard,
	Stat
} from '@/components/profile/profile-cards'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'

import { formatMoney } from '@/lib/format-money'
import { schoolNow, toSchoolTime } from '@/lib/school-time'

import { useStudent } from './api/use-student'
import { StudentTelegramCard } from './student-telegram-card'
import type { StudentResponse } from '@/api/generated/models'
import {
	useCanDeleteStudents,
	useCanManageFinance,
	useCanManageStudents,
	useIsTeacherOnly,
	useSchoolTimezone
} from '@/features/auth/api/use-organization-role'
import {
	usePayments,
	useStudentBalance
} from '@/features/income/api/use-payments'
import { PaymentFormDialog } from '@/features/income/payment-form-dialog'
import {
	PAYMENT_METHOD_LABELS,
	formatLessons
} from '@/features/income/payment-options'
import {
	PaymentStatusBadge,
	type RefundDialogState,
	RefundDialogs
} from '@/features/income/payment-refunds'
import { canRefund } from '@/features/income/refund-form-schema'
import { useLessons } from '@/features/lessons/api/use-lessons'
import {
	FALLBACK_DEFAULT_LESSON_DURATION,
	LESSON_STATUS_BADGE_VARIANTS,
	LESSON_STATUS_LABELS,
	formatDuration,
	getStudentLessonDuration
} from '@/features/lessons/lesson-options'
import { StudentScheduleCard } from '@/features/schedule/student-schedule-card'
import { useOrganizationSettings } from '@/features/settings/api/use-organization-settings'
import { ArchiveStudentDialog } from '@/features/students/archive-student-dialog'
import { DeleteStudentDialog } from '@/features/students/delete-student-dialog'
import {
	STUDENT_STATUS_BADGE_VARIANTS,
	STUDENT_STATUS_LABELS,
	formatAge,
	getAge,
	getStudentFullName
} from '@/features/students/format'
import { StudentFormDialog } from '@/features/students/student-form-dialog'
import { TIMEZONE_OPTIONS } from '@/features/students/timezones'
import { useRestoreStudentAction } from '@/features/students/use-restore-student-action'
import { formatStudyLevel } from '@/features/study-levels/format'
import { formatDate } from '@/features/teachers/format'
import { TeacherLinks } from '@/features/teachers/teacher-links'

// Один и тот же запрос в шапке и в блоке занятий — react-query загрузит его один раз
function getStudentLessonsQuery(studentId: string) {
	// Предстоящие занятия видны в расписании и календаре, здесь — история
	return { studentId, upcoming: 'false', limit: 10 } as const
}

function getInitials(fullName: string) {
	return fullName
		.split(' ')
		.map(part => part[0])
		.join('')
}

function getTimezoneLabel(timezone: string | null) {
	if (!timezone) return 'Как в организации'

	return (
		TIMEZONE_OPTIONS.find(option => option.value === timezone)?.label ??
		timezone
	)
}

type StudentProfilePageProps = {
	studentId: string
}

function ProfileHeader({ student }: { student: StudentResponse }) {
	const isTeacherOnly = useIsTeacherOnly()
	const settings = useOrganizationSettings()
	const fullName = getStudentFullName(student)
	const subtitle = [
		student.birthDate && formatAge(getAge(student.birthDate)),
		student.level && formatStudyLevel(student.level)
	]
		.filter(Boolean)
		.join(', ')

	return (
		<section className='overflow-hidden rounded-lg border border-[#C9D6CC] bg-[#F7F8F3]'>
			<div className='grid gap-0 lg:grid-cols-[minmax(18rem,22rem)_1fr]'>
				<aside className='border-b border-[#C9D6CC] bg-[#101319] p-5 text-white lg:border-r lg:border-b-0'>
					<Button
						variant='outline'
						size='sm'
						nativeButton={false}
						className='mb-8 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white'
						render={<Link href='/students' />}
					>
						<ArrowLeft className='size-4' aria-hidden />К списку
					</Button>

					<div className='flex items-start gap-4'>
						<div className='flex size-14 shrink-0 items-center justify-center rounded-lg bg-[#E4EEE7] text-xl font-semibold text-[#1F5A3D]'>
							{getInitials(fullName)}
						</div>
						<div className='min-w-0'>
							<h1 className='text-2xl leading-8 font-semibold tracking-normal'>
								{fullName}
							</h1>
							<p className='mt-1 text-sm leading-5 text-white/70'>
								{subtitle || 'Ученик'}
							</p>
						</div>
					</div>

					<Separator className='my-6 bg-white/15' />

					<div className='space-y-4'>
						<div>
							<p className='text-sm leading-5 text-white/60'>
								Цель обучения
							</p>
							<p className='mt-1 text-sm leading-6 text-white'>
								—
							</p>
						</div>
						{/* Преподавателю не показываем, кто ещё ведёт ученика */}
						{isTeacherOnly ? null : (
							<div>
								<p className='text-sm leading-5 text-white/60'>
									{student.teachers.length > 1
										? 'Преподаватели'
										: 'Преподаватель'}
								</p>
								<p className='mt-1 text-sm leading-5 font-medium text-white'>
									<TeacherLinks
										teachers={student.teachers}
										archivedClassName='text-white/60'
									/>
								</p>
							</div>
						)}
						<div>
							<p className='text-sm leading-5 text-white/60'>
								Длительность занятия
							</p>
							<p className='mt-1 text-sm leading-5 font-medium text-white'>
								{student.lessonDuration || settings.data
									? formatDuration(
											getStudentLessonDuration(
												student,
												settings.data
													?.defaultLessonDuration ??
													FALLBACK_DEFAULT_LESSON_DURATION
											)
										)
									: '—'}
							</p>
						</div>
						<div>
							<p className='text-sm leading-5 text-white/60'>
								Часовой пояс
							</p>
							<p className='mt-1 text-sm leading-5 font-medium text-white'>
								{getTimezoneLabel(student.timezone)}
							</p>
						</div>
						<div>
							<p className='text-sm leading-5 text-white/60'>
								Добавлен
							</p>
							<p className='mt-1 text-sm leading-5 font-medium text-white'>
								{formatDate(student.createdAt)}
							</p>
						</div>
					</div>
				</aside>

				<div className='grid content-between gap-6 p-5 sm:p-6'>
					<div>
						<div className='flex flex-wrap items-center gap-2'>
							<Badge
								variant={
									STUDENT_STATUS_BADGE_VARIANTS[
										student.status
									]
								}
							>
								{STUDENT_STATUS_LABELS[student.status]}
							</Badge>
							<Badge variant='outline'>ID: {student.id}</Badge>
							<StatusAction student={student} />
						</div>
						<p className='mt-4 max-w-2xl text-sm leading-6 text-[#3D453D]'>
							Профиль собран как рабочая карточка преподавателя:
							ближайшее занятие, остаток, контакты и история
							доступны без переходов.
						</p>
					</div>

					<div className='grid min-w-0 gap-3 sm:grid-cols-3'>
						<NextLessonStat studentId={student.id} />
						<BalanceStat studentId={student.id} />
						<CompletedLessonsStat studentId={student.id} />
					</div>
				</div>
			</div>
		</section>
	)
}

function StatusAction({ student }: { student: StudentResponse }) {
	const router = useRouter()
	const canManage = useCanManageStudents()
	const canDelete = useCanDeleteStudents()
	const [editOpen, setEditOpen] = useState(false)
	const [archiveOpen, setArchiveOpen] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const { restore, isPending: isRestoring } = useRestoreStudentAction()
	const isArchived = student.status === 'ARCHIVED'

	if (!canManage) return null

	return (
		<div className='ml-auto flex flex-wrap gap-2'>
			<Button
				variant='outline'
				size='sm'
				onClick={() => setEditOpen(true)}
			>
				<Pencil data-icon='inline-start' />
				Редактировать
			</Button>
			{isArchived ? (
				<Button
					variant='outline'
					size='sm'
					disabled={isRestoring}
					onClick={() => restore(student.id)}
				>
					<ArchiveRestore data-icon='inline-start' />
					Восстановить
				</Button>
			) : (
				<Button
					variant='outline'
					size='sm'
					onClick={() => setArchiveOpen(true)}
				>
					<Archive data-icon='inline-start' />В архив
				</Button>
			)}
			{canDelete ? (
				<Button
					variant='ghost'
					size='sm'
					className='text-destructive hover:text-destructive'
					onClick={() => setDeleteOpen(true)}
				>
					<Trash2 data-icon='inline-start' />
					Удалить
				</Button>
			) : null}
			<StudentFormDialog
				student={student}
				open={editOpen}
				onOpenChange={setEditOpen}
			/>
			<ArchiveStudentDialog
				student={student}
				open={archiveOpen}
				onOpenChange={setArchiveOpen}
			/>
			{canDelete ? (
				<DeleteStudentDialog
					student={student}
					open={deleteOpen}
					onOpenChange={setDeleteOpen}
					onArchiveRequest={() => setArchiveOpen(true)}
					onDeleted={() => router.replace('/students')}
				/>
			) : null}
		</div>
	)
}

function BalanceStat({ studentId }: { studentId: string }) {
	const { data: balance } = useStudentBalance(studentId)

	return (
		<Stat
			label={balance && balance.lessonsLeft < 0 ? 'В долг' : 'Остаток'}
			value={balance ? formatLessons(Math.abs(balance.lessonsLeft)) : '—'}
			tone='accent'
		/>
	)
}

function NextLessonStat({ studentId }: { studentId: string }) {
	const timezone = useSchoolTimezone()
	const [now] = useState(() => Date.now())
	const { data } = useLessons({
		studentId,
		status: 'SCHEDULED',
		from: schoolNow(timezone).format('YYYY-MM-DD'),
		limit: 100
	})
	// Список идёт от поздних к ранним: ближайшее занятие — последнее
	const next = data?.items.findLast(
		lesson => Date.parse(lesson.startsAt) > now
	)

	return (
		<Stat
			label='Следующее занятие'
			value={
				next
					? toSchoolTime(next.startsAt, timezone)
							.locale('ru')
							.format('D MMM, HH:mm')
					: '—'
			}
		/>
	)
}

function CompletedLessonsStat({ studentId }: { studentId: string }) {
	const { data } = useLessons(getStudentLessonsQuery(studentId))

	return (
		<Stat
			label='Проведено занятий'
			value={data ? String(data.summary.lessonsCount) : '—'}
		/>
	)
}

function Contacts({ student }: { student: StudentResponse }) {
	return (
		<SectionCard
			title='Контакты'
			description='Каналы для связи с учеником и родителем.'
			icon={UserRound}
		>
			<div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
				<ContactRow
					icon={Phone}
					label='Телефон'
					value={student.phone ?? '—'}
				/>
				<ContactRow
					icon={Mail}
					label='Почта'
					value={student.email ?? '—'}
				/>
				<ContactRow
					icon={MessageCircle}
					label='Telegram'
					value={student.telegram ? `@${student.telegram}` : '—'}
				/>
				<ContactRow icon={UsersRound} label='Родитель' value='—' />
			</div>
		</SectionCard>
	)
}

function Lessons({ studentId }: { studentId: string }) {
	const timezone = useSchoolTimezone()
	const { data, isPending, isError } = useLessons(
		getStudentLessonsQuery(studentId)
	)
	const lessons = data?.items ?? []

	return (
		<SectionCard
			title='Занятия'
			description='Последние занятия ученика: дата, преподаватель и тема.'
			icon={CheckCircle2}
		>
			{lessons.length ? (
				<>
					<div className='grid gap-3 md:hidden'>
						{lessons.map(lesson => {
							const startsAt = toSchoolTime(
								lesson.startsAt,
								timezone
							)

							return (
								<div
									key={lesson.id}
									className='min-w-0 rounded-md border border-[#D8DED2] bg-[#FBFCF8] p-3'
								>
									<div className='flex flex-wrap items-center justify-between gap-2'>
										<p className='leading-5 font-medium text-[#101319] tabular-nums'>
											{startsAt.format(
												'DD.MM.YYYY HH:mm'
											)}
										</p>
										<Badge
											variant={
												LESSON_STATUS_BADGE_VARIANTS[
													lesson.status
												]
											}
										>
											{
												LESSON_STATUS_LABELS[
													lesson.status
												]
											}
										</Badge>
									</div>
									<p className='mt-2 text-sm leading-5 text-[#3D453D]'>
										{lesson.topic ?? 'Без темы'}
									</p>
									<p className='mt-1 text-xs leading-4 text-[#5D665B]'>
										{lesson.teacher.fullName} ·{' '}
										{lesson.durationMin} мин
									</p>
								</div>
							)
						})}
					</div>

					<div className='hidden md:block'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Дата</TableHead>
									<TableHead>Преподаватель</TableHead>
									<TableHead>Тема</TableHead>
									<TableHead>Длительность</TableHead>
									<TableHead>Статус</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{lessons.map(lesson => {
									const startsAt = toSchoolTime(
										lesson.startsAt,
										timezone
									)

									return (
										<TableRow key={lesson.id}>
											<TableCell className='font-medium text-[#101319] tabular-nums'>
												{startsAt.format('DD.MM.YYYY')}
												<span className='ml-2 font-normal text-[#5D665B]'>
													{startsAt.format('HH:mm')}
												</span>
											</TableCell>
											<TableCell>
												<Link
													href={`/teacher/${lesson.teacher.id}`}
													className='hover:underline'
												>
													{lesson.teacher.fullName}
												</Link>
											</TableCell>
											<TableCell className='min-w-56 leading-5 whitespace-normal'>
												{lesson.topic ?? '—'}
											</TableCell>
											<TableCell>
												{lesson.durationMin} мин
											</TableCell>
											<TableCell>
												<Badge
													variant={
														LESSON_STATUS_BADGE_VARIANTS[
															lesson.status
														]
													}
												>
													{
														LESSON_STATUS_LABELS[
															lesson.status
														]
													}
												</Badge>
											</TableCell>
										</TableRow>
									)
								})}
							</TableBody>
						</Table>
					</div>
					{data && data.total > lessons.length ? (
						<p className='mt-3 text-sm leading-5 text-[#5D665B]'>
							Показаны последние {lessons.length} из {data.total}.
						</p>
					) : null}
				</>
			) : (
				<p className='text-sm leading-5 text-[#5D665B]'>
					{isPending
						? 'Загрузка занятий…'
						: isError
							? 'Не удалось загрузить занятия.'
							: 'Занятий пока нет.'}
				</p>
			)}
		</SectionCard>
	)
}

function Payments({ student }: { student: StudentResponse }) {
	const studentId = student.id
	const isArchived = student.status === 'ARCHIVED'
	// Архивному ученику оплату не внести: сначала его нужно восстановить
	const canManageFinance = useCanManageFinance()
	const canManage = canManageFinance && !isArchived
	// Вернуть остаток можно и после ухода ученика в архив
	const [refundDialog, setRefundDialog] = useState<RefundDialogState | null>(
		null
	)
	const [dialogOpen, setDialogOpen] = useState(false)
	const { data: balance } = useStudentBalance(studentId)
	const { data, isPending, isError } = usePayments({ studentId, limit: 20 })
	const payments = data?.items ?? []

	return (
		<SectionCard
			title='Оплаты занятий'
			description='Внесённые оплаты и начисленные за них пакеты занятий.'
			icon={ReceiptText}
		>
			<div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
				<p className='text-sm leading-5 text-[#3D453D]'>
					{balance ? (
						<>
							Начислено {balance.lessonsTotal}, использовано{' '}
							{balance.lessonsUsed}
							{balance.lessonsRefunded
								? `, возвращено ${balance.lessonsRefunded}`
								: ''}
							,{' '}
							{balance.lessonsLeft < 0 ? (
								<>
									в долг{' '}
									<span className='text-destructive font-semibold'>
										{-balance.lessonsLeft}
									</span>{' '}
									(спишется со следующей оплаты)
								</>
							) : (
								<>
									осталось{' '}
									<span className='font-semibold text-[#1F5A3D]'>
										{balance.lessonsLeft}
									</span>
								</>
							)}
							{balance.lastPaidOn
								? ` · последняя оплата ${formatDate(balance.lastPaidOn)}`
								: ''}
						</>
					) : (
						'—'
					)}
				</p>
				<div className='flex flex-wrap gap-2'>
					{canManageFinance && payments.some(canRefund) ? (
						<Button
							size='sm'
							variant='outline'
							onClick={() =>
								setRefundDialog({ type: 'refund', student })
							}
						>
							<Undo2 data-icon='inline-start' />
							Вернуть деньги
						</Button>
					) : null}
					{canManage ? (
						<Button size='sm' onClick={() => setDialogOpen(true)}>
							<Plus data-icon='inline-start' />
							Внести оплату
						</Button>
					) : null}
				</div>
			</div>

			{payments.length ? (
				<>
					<div className='grid gap-3 md:hidden'>
						{payments.map(payment => (
							<div
								key={payment.id}
								className='min-w-0 rounded-md border border-[#D8DED2] bg-[#FBFCF8] p-3'
							>
								<div className='flex flex-wrap items-center justify-between gap-2'>
									<p className='leading-5 font-medium text-[#101319]'>
										{formatMoney(
											payment.amount,
											payment.currency
										)}
									</p>
									<PaymentStatusBadge payment={payment} />
								</div>
								<p className='mt-2 text-sm leading-5 text-[#3D453D]'>
									{payment.lessonsCount
										? formatLessons(payment.lessonsCount)
										: '—'}
									, {PAYMENT_METHOD_LABELS[payment.method]}
								</p>
								<p className='mt-1 text-xs leading-4 text-[#5D665B]'>
									{formatDate(payment.paidOn)}
								</p>
								{payment.refunds.map(refund => (
									<div
										key={refund.id}
										className='mt-3 flex items-center justify-between gap-2 border-t border-[#D8DED2] pt-2 text-sm'
									>
										<p>
											<span className='font-medium'>
												Возврат{' '}
												{formatMoney(
													refund.amount,
													payment.currency
												)}
											</span>
											<span className='block text-xs text-[#5D665B]'>
												{formatDate(refund.refundedOn)},{' '}
												{formatLessons(
													refund.lessonsCount
												)}
											</span>
										</p>
										{canManageFinance ? (
											<CancelRefundButton
												onClick={() =>
													setRefundDialog({
														type: 'cancel-refund',
														payment,
														refund
													})
												}
											/>
										) : null}
									</div>
								))}
							</div>
						))}
					</div>

					<div className='hidden md:block'>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Дата</TableHead>
									<TableHead>Сумма</TableHead>
									<TableHead>Пакет</TableHead>
									<TableHead>Способ</TableHead>
									<TableHead>Статус</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{payments.map(payment => (
									<Fragment key={payment.id}>
										<TableRow>
											<TableCell className='font-medium text-[#101319]'>
												{dayjs(payment.paidOn).format(
													'DD.MM.YYYY'
												)}
											</TableCell>
											<TableCell className='tabular-nums'>
												{formatMoney(
													payment.amount,
													payment.currency
												)}
											</TableCell>
											<TableCell>
												{payment.lessonsCount
													? formatLessons(
															payment.lessonsCount
														)
													: '—'}
											</TableCell>
											<TableCell>
												{
													PAYMENT_METHOD_LABELS[
														payment.method
													]
												}
											</TableCell>
											<TableCell>
												<PaymentStatusBadge
													payment={payment}
												/>
											</TableCell>
										</TableRow>
										{payment.refunds.map(refund => (
											<TableRow
												key={refund.id}
												className='text-[#5D665B]'
											>
												<TableCell>
													Возврат{' '}
													{dayjs(
														refund.refundedOn
													).format('DD.MM.YYYY')}
												</TableCell>
												<TableCell className='tabular-nums'>
													−
													{formatMoney(
														refund.amount,
														payment.currency
													)}
												</TableCell>
												<TableCell>
													−
													{formatLessons(
														refund.lessonsCount
													)}
												</TableCell>
												<TableCell>
													{
														PAYMENT_METHOD_LABELS[
															refund.method
														]
													}
												</TableCell>
												<TableCell>
													{canManageFinance ? (
														<CancelRefundButton
															onClick={() =>
																setRefundDialog(
																	{
																		type: 'cancel-refund',
																		payment,
																		refund
																	}
																)
															}
														/>
													) : null}
												</TableCell>
											</TableRow>
										))}
									</Fragment>
								))}
							</TableBody>
						</Table>
					</div>
				</>
			) : (
				<p className='text-sm leading-5 text-[#5D665B]'>
					{isPending
						? 'Загрузка…'
						: isError
							? 'Не удалось загрузить оплаты.'
							: 'Оплат пока нет.'}
				</p>
			)}

			{canManage ? (
				<PaymentFormDialog
					open={dialogOpen}
					onOpenChange={setDialogOpen}
					studentId={studentId}
				/>
			) : null}
			<RefundDialogs
				state={refundDialog}
				onClose={() => setRefundDialog(null)}
			/>
		</SectionCard>
	)
}

function CancelRefundButton({ onClick }: { onClick: () => void }) {
	return (
		<Button variant='ghost' size='sm' onClick={onClick}>
			Отменить
			<span className='sr-only'> возврат</span>
		</Button>
	)
}

function Notes({ student }: { student: StudentResponse }) {
	return (
		<SectionCard title='Общая информация' icon={UserRound}>
			<p className='rounded-md border border-[#D8DED2] bg-[#FBFCF8] px-3 py-2 text-sm leading-6 whitespace-pre-line text-[#3D453D]'>
				{student.note ?? '—'}
			</p>
		</SectionCard>
	)
}

function ProfileState({
	title,
	description
}: {
	title: string
	description: string
}) {
	return (
		<section className='grid justify-items-start gap-4 rounded-lg border border-[#C9D6CC] bg-[#F7F8F3] p-6'>
			<div className='flex size-10 items-center justify-center rounded-md bg-[#E4EEE7] text-[#1F5A3D]'>
				<SearchX className='size-5' aria-hidden />
			</div>
			<div>
				<h1 className='text-lg leading-7 font-semibold text-[#101319]'>
					{title}
				</h1>
				<p className='mt-1 text-sm leading-6 text-[#3D453D]'>
					{description}
				</p>
			</div>
			<Button
				variant='outline'
				size='sm'
				nativeButton={false}
				render={<Link href='/students' />}
			>
				<ArrowLeft className='size-4' aria-hidden />К списку
			</Button>
		</section>
	)
}

function ProfileSkeleton() {
	return (
		<>
			<Skeleton className='h-80 w-full rounded-lg' />
			<div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]'>
				<Skeleton className='h-96 w-full rounded-lg' />
				<Skeleton className='h-48 w-full rounded-lg' />
			</div>
		</>
	)
}

function StudentProfileContent({ studentId }: StudentProfilePageProps) {
	const { data: student, isPending, error } = useStudent(studentId)
	const isTeacherOnly = useIsTeacherOnly()
	const canManageStudents = useCanManageStudents()

	if (isPending) {
		return <ProfileSkeleton />
	}

	if (error || !student) {
		return error?.response?.status === 404 ? (
			<ProfileState
				title='Ученик не найден'
				description='Возможно, он был удалён или относится к другой организации.'
			/>
		) : (
			<ProfileState
				title='Не удалось загрузить профиль'
				description='Обновите страницу или попробуйте позже.'
			/>
		)
	}

	return (
		<>
			<ProfileHeader student={student} />

			<div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]'>
				<div className='grid min-w-0 gap-4'>
					<Contacts student={student} />
					<Lessons studentId={student.id} />
					{/* Платежи — финансы школы, преподавателю они не показываются */}
					{isTeacherOnly ? null : <Payments student={student} />}
				</div>
				<div className='grid min-w-0 content-start gap-4'>
					<StudentScheduleCard student={student} />
					<Notes student={student} />
					{canManageStudents ? (
						<StudentTelegramCard student={student} />
					) : null}
				</div>
			</div>
		</>
	)
}

export default function StudentProfilePage({
	studentId
}: StudentProfilePageProps) {
	return (
		<main className='mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 lg:px-8 lg:py-8'>
			<StudentProfileContent studentId={studentId} />
		</main>
	)
}
