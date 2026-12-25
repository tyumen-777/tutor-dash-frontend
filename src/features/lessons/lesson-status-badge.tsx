import { Badge } from '@/components/ui/badge'

import { getLessonStatusBadge } from './lesson-options'
import type { LessonResponse } from '@/api/generated/models'

export function LessonStatusBadge({
	lesson
}: {
	lesson: Pick<LessonResponse, 'status' | 'attendance'> &
		Partial<Pick<LessonResponse, 'missedPayShare'>>
}) {
	const badge = getLessonStatusBadge(lesson)

	return (
		<Badge variant={badge.variant} title={badge.title}>
			{badge.label}
		</Badge>
	)
}
