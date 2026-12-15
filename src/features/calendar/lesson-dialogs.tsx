'use client'

import { useState } from 'react'

import { LessonDetailsDialog } from './lesson-details-dialog'
import { PlanLessonDialog } from './plan-lesson-dialog'
import type { LessonResponse } from '@/api/generated/models'
import { CancelLessonDialog } from '@/features/lessons/cancel-lesson-dialog'
import { LessonFormDialog } from '@/features/lessons/lesson-form-dialog'

/**
 * Lesson card together with the dialogs it leads to: reschedule, edit and
 * cancel. Mount it only while open.
 */
export function LessonDialogs({
	lesson,
	onClose
}: {
	lesson: LessonResponse
	onClose: () => void
}) {
	const [step, setStep] = useState<
		'details' | 'reschedule' | 'edit' | 'cancel'
	>('details')

	if (step === 'reschedule') {
		return <PlanLessonDialog lesson={lesson} onClose={() => onClose()} />
	}

	if (step === 'edit') {
		return (
			<LessonFormDialog
				lesson={lesson}
				open
				onOpenChange={open => (open ? undefined : onClose())}
			/>
		)
	}

	if (step === 'cancel') {
		return (
			<CancelLessonDialog
				lesson={lesson}
				open
				onOpenChange={open => (open ? undefined : onClose())}
			/>
		)
	}

	return (
		<LessonDetailsDialog
			lesson={lesson}
			onClose={onClose}
			onReschedule={() => setStep('reschedule')}
			onEdit={() => setStep('edit')}
			onCancel={() => setStep('cancel')}
		/>
	)
}
