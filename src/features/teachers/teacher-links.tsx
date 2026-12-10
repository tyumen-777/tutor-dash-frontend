import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

type TeacherRef = {
	id: string
	fullName: string
	/** false — преподаватель в архиве, ссылка приглушена */
	isActive?: boolean
}

/**
 * Преподаватели ученика ссылками через запятую. У ученика их может быть
 * несколько: абонемент общий, занятие с любым списывает урок.
 */
export function TeacherLinks({
	teachers,
	empty = '—',
	className,
	archivedClassName = 'text-muted-foreground'
}: {
	teachers: TeacherRef[]
	empty?: ReactNode
	className?: string
	archivedClassName?: string
}) {
	if (!teachers.length) {
		return <>{empty}</>
	}

	return (
		<>
			{teachers.map((teacher, index) => (
				<Fragment key={teacher.id}>
					{index > 0 ? ', ' : null}
					<Link
						href={`/teacher/${teacher.id}`}
						className={cn(
							'hover:underline',
							teacher.isActive === false && archivedClassName,
							className
						)}
					>
						{teacher.fullName}
					</Link>
				</Fragment>
			))}
		</>
	)
}
