'use client'

import {
	usePasswordResetControllerConfirm,
	usePasswordResetControllerRequest
} from '@/api/generated/password-reset/password-reset'

export function useRequestPasswordReset() {
	return usePasswordResetControllerRequest()
}

export function useConfirmPasswordReset() {
	return usePasswordResetControllerConfirm()
}
