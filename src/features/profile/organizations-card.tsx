'use client'

import { Building2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { UNKNOWN_ERROR_MESSAGE } from '@/api/errors'
import type { AuthSessionResponse } from '@/api/generated/models'
import { useSetActiveOrganization } from '@/features/auth/api/use-set-active-organization'
import { getOrganizationRoleLabel } from '@/features/auth/organization-role'

export function OrganizationsCard({
	session
}: {
	session: AuthSessionResponse
}) {
	const router = useRouter()
	const setActiveOrganization = useSetActiveOrganization()
	const pendingId = setActiveOrganization.isPending
		? setActiveOrganization.variables?.data.organizationId
		: undefined
	const activeId = session.session.activeOrganizationId

	function switchTo(organizationId: string) {
		setActiveOrganization.mutate(
			{ data: { organizationId } },
			{
				onSuccess: () => {
					// Преподавателя главная сама отправит в его кабинет
					router.replace('/')
					router.refresh()
				},
				onError: () => toast.error(UNKNOWN_ERROR_MESSAGE)
			}
		)
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className='flex items-center gap-2'>
					<Building2 className='size-5' aria-hidden='true' />
					Мои школы
				</CardTitle>
				<CardDescription>
					Школы, в которых у вас есть доступ, и ваша роль в каждой.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<ul className='divide-y rounded-md border'>
					{session.organizations.map(organization => {
						const isActive = organization.id === activeId

						return (
							<li
								key={organization.id}
								className='flex flex-wrap items-center justify-between gap-3 px-4 py-3'
							>
								<div className='min-w-0'>
									<p className='truncate font-medium'>
										{organization.name}
									</p>
									<p className='text-muted-foreground text-sm'>
										{getOrganizationRoleLabel(
											organization.role
										)}
									</p>
								</div>
								{isActive ? (
									<Badge variant='success'>Текущая</Badge>
								) : (
									<Button
										variant='outline'
										size='sm'
										disabled={
											setActiveOrganization.isPending
										}
										onClick={() =>
											switchTo(organization.id)
										}
									>
										{pendingId === organization.id
											? 'Переходим…'
											: 'Перейти'}
									</Button>
								)}
							</li>
						)
					})}
				</ul>
			</CardContent>
		</Card>
	)
}
