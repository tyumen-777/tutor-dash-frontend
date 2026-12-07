'use client'

import { Archive, ArchiveRestore, MoreHorizontal, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

import { ArchiveStudentDialog } from './archive-student-dialog'
import { DeleteStudentDialog } from './delete-student-dialog'
import { StudentFormDialog } from './student-form-dialog'
import { useRestoreStudentAction } from './use-restore-student-action'
import type { StudentResponse } from '@/api/generated/models'
import {
	useCanDeleteStudents,
	useCanManageStudents
} from '@/features/auth/api/use-organization-role'

export function StudentActions({ student }: { student: StudentResponse }) {
	const canManage = useCanManageStudents()
	const [editOpen, setEditOpen] = useState(false)
	const canDelete = useCanDeleteStudents()
	const [archiveOpen, setArchiveOpen] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)
	const { restore, isPending: isRestoring } = useRestoreStudentAction()
	const isArchived = student.status === 'ARCHIVED'

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={<Button variant='ghost' className='h-8 w-8 p-0' />}
				>
					<span className='sr-only'>Открыть меню</span>
					<MoreHorizontal className='h-4 w-4' />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuLabel>Действия</DropdownMenuLabel>
					<DropdownMenuItem
						onClick={() =>
							navigator.clipboard.writeText(student.id)
						}
					>
						Скопировать ID
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						render={<Link href={`/student/${student.id}`} />}
					>
						Открыть профиль
					</DropdownMenuItem>
					{canManage ? (
						<DropdownMenuItem onClick={() => setEditOpen(true)}>
							Редактировать
						</DropdownMenuItem>
					) : null}
					<DropdownMenuItem>Запланировать занятие</DropdownMenuItem>
					{canManage ? (
						<>
							<DropdownMenuSeparator />
							{isArchived ? (
								<DropdownMenuItem
									disabled={isRestoring}
									onClick={() => restore(student.id)}
								>
									<ArchiveRestore />
									Восстановить
								</DropdownMenuItem>
							) : (
								<DropdownMenuItem
									onClick={() => setArchiveOpen(true)}
								>
									<Archive />В архив
								</DropdownMenuItem>
							)}
						</>
					) : null}
					{canDelete ? (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								variant='destructive'
								onClick={() => setDeleteOpen(true)}
							>
								<Trash2 />
								Удалить
							</DropdownMenuItem>
						</>
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>

			{canManage ? (
				<>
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
				</>
			) : null}
			{canDelete ? (
				<DeleteStudentDialog
					student={student}
					open={deleteOpen}
					onOpenChange={setDeleteOpen}
					onArchiveRequest={() => setArchiveOpen(true)}
				/>
			) : null}
		</>
	)
}
