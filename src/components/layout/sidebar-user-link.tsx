'use client'

import Link from 'next/link'

import { SidebarMenuButton, useSidebar } from '@/components/ui/sidebar'

import { useBackendAuthControllerMe } from '@/api/generated/backend-auth/backend-auth'
import { getInitials } from '@/features/profile/user-display'

/** Current user at the bottom of the sidebar; opens the profile. */
export function SidebarUserLink({ isActive }: { isActive: boolean }) {
	const { data: session } = useBackendAuthControllerMe()
	const { setOpenMobile } = useSidebar()
	const user = session?.user

	return (
		<SidebarMenuButton
			size='lg'
			tooltip={user ? `Профиль: ${user.name}` : 'Профиль'}
			isActive={isActive}
			render={
				<Link href='/profile' onClick={() => setOpenMobile(false)}>
					{/* Центр кружка на одной оси с иконками пунктов меню */}
					<span
						className='-mx-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#E4EEE7] text-[10px] font-semibold text-[#1F5A3D] group-data-[collapsible=icon]:mx-0'
						aria-hidden='true'
					>
						{user ? getInitials(user.name) : null}
					</span>
					<span className='min-w-0 group-data-[collapsible=icon]:hidden'>
						<span className='block truncate text-sm leading-5 font-medium'>
							{user?.name ?? 'Профиль'}
						</span>
						<span className='text-sidebar-foreground/70 block truncate text-xs leading-4'>
							{user?.email}
						</span>
					</span>
				</Link>
			}
		/>
	)
}
