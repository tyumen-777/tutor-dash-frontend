'use client'

import { Skeleton } from '@/components/ui/skeleton'

import { useProfile } from './api/use-profile'
import { ChangePasswordCard } from './change-password-card'
import { OrganizationsCard } from './organizations-card'
import { PersonalDataCard } from './personal-data-card'
import { SessionsCard } from './sessions-card'
import { useBackendAuthControllerMe } from '@/api/generated/backend-auth/backend-auth'

export default function ProfilePage() {
	const { data: profile, isError } = useProfile()
	const { data: session } = useBackendAuthControllerMe()

	return (
		<div className='container mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10'>
			<div className='space-y-1'>
				<h1 className='text-2xl font-semibold'>Профиль</h1>
				<p className='text-muted-foreground text-sm'>
					Ваши данные, школы, пароль и устройства, на которых выполнен
					вход.
				</p>
			</div>

			{profile ? (
				<PersonalDataCard profile={profile} />
			) : isError ? (
				<p role='alert' className='text-destructive text-sm'>
					Не удалось загрузить профиль. Обновите страницу или
					попробуйте позже.
				</p>
			) : (
				<Skeleton className='h-72' />
			)}

			{session && session.organizations.length > 0 ? (
				<OrganizationsCard session={session} />
			) : null}

			<ChangePasswordCard />
			<SessionsCard />
		</div>
	)
}
