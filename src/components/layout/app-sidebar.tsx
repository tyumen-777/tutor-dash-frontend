'use client'

import {
	BookOpenCheck,
	BriefcaseBusiness,
	CalendarDays,
	ChevronRight,
	GraduationCap,
	Home,
	type LucideIcon,
	PanelLeftClose,
	PanelLeftOpen,
	Settings,
	UserRound,
	UsersRound,
	WalletCards
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger
} from '@/components/ui/collapsible'
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarProvider,
	SidebarRail,
	SidebarSeparator,
	SidebarTrigger,
	useSidebar
} from '@/components/ui/sidebar'

import { SidebarUserLink } from './sidebar-user-link'
import { TeacherRouteGuard } from './teacher-route-guard'
import {
	useActiveOrganization,
	useCanManageSettings,
	useIsTeacherOnly
} from '@/features/auth/api/use-organization-role'
import { LogoutButton } from '@/features/auth/components/logout-button'

type NavigationLink = {
	title: string
	href: string
	icon: LucideIcon
}

type NavigationGroup = {
	title: string
	icon: LucideIcon
	children: {
		title: string
		href: string
		// Только для владельца и администратора
		managersOnly?: boolean
	}[]
}

const navigation: (NavigationLink | NavigationGroup)[] = [
	{ title: 'Обзор', href: '/', icon: Home },
	{ title: 'Календарь', href: '/calendar', icon: CalendarDays },
	{ title: 'Ученики', href: '/students', icon: UsersRound },
	{ title: 'Преподаватели', href: '/teachers', icon: BriefcaseBusiness },
	{ title: 'Занятия', href: '/lessons', icon: GraduationCap },
	{
		title: 'Финансы',
		icon: WalletCards,
		children: [
			{ title: 'Расходы', href: '/expenses' },
			{ title: 'Поступления', href: '/income' },
			{ title: 'Выплаты', href: '/payouts' },
			{ title: 'История операций', href: '/history' }
		]
	},
	{
		title: 'Настройки',
		icon: Settings,
		children: [
			{ title: 'Школа', href: '/settings/school' },
			{ title: 'Компания', href: '/settings/company' },
			{ title: 'Персонал', href: '/settings/staff', managersOnly: true },
			{ title: 'Каникулы', href: '/settings/vacations' },
			{ title: 'Закрытие месяцев', href: '/settings/periods' }
		]
	}
]

// Преподаватель работает только со своим кабинетом, занятиями и учениками
const teacherNavigation: NavigationLink[] = [
	{ title: 'Мой кабинет', href: '/me', icon: UserRound },
	{ title: 'Календарь', href: '/calendar', icon: CalendarDays },
	{ title: 'Занятия', href: '/lessons', icon: GraduationCap },
	{ title: 'Мои ученики', href: '/students', icon: UsersRound }
]

function isActiveRoute(pathname: string, href: string) {
	if (href === '/') {
		return pathname === '/'
	}

	return pathname === href || pathname.startsWith(`${href}/`)
}

function SidebarNavigationGroup({
	item,
	pathname,
	setOpenMobile
}: {
	item: NavigationGroup
	pathname: string
	setOpenMobile: (open: boolean) => void
}) {
	const Icon = item.icon
	const isActive = item.children.some(child =>
		isActiveRoute(pathname, child.href)
	)
	const [userOpen, setUserOpen] = useState(isActive)
	const canManage = useCanManageSettings()
	const children = item.children.filter(
		child => canManage || !child.managersOnly
	)
	const open = isActive || userOpen

	return (
		<Collapsible
			open={open}
			onOpenChange={setUserOpen}
			className='group/collapsible'
			render={<SidebarMenuItem />}
		>
			<CollapsibleTrigger
				render={
					<SidebarMenuButton
						tooltip={item.title}
						isActive={isActive}
						size='lg'
					>
						<Icon aria-hidden='true' />
						<span className='group-data-[collapsible=icon]:hidden'>
							{item.title}
						</span>
						<ChevronRight
							className='ml-auto transition-transform group-data-[collapsible=icon]:hidden group-data-[open]/collapsible:rotate-90'
							aria-hidden='true'
						/>
					</SidebarMenuButton>
				}
			/>

			<CollapsibleContent>
				<SidebarMenuSub>
					{children.map(child => (
						<SidebarMenuSubItem key={child.href}>
							<SidebarMenuSubButton
								isActive={isActiveRoute(pathname, child.href)}
								render={
									<Link
										href={child.href}
										onClick={() => setOpenMobile(false)}
									>
										<span>{child.title}</span>
									</Link>
								}
							/>
						</SidebarMenuSubItem>
					))}
				</SidebarMenuSub>
			</CollapsibleContent>
		</Collapsible>
	)
}

function SidebarNavigation({ pathname }: { pathname: string }) {
	const { setOpenMobile } = useSidebar()
	const items = useIsTeacherOnly() ? teacherNavigation : navigation

	return (
		<SidebarMenu className='gap-1'>
			{items.map(item => {
				const Icon = item.icon

				if ('children' in item) {
					return (
						<SidebarNavigationGroup
							key={item.title}
							item={item}
							pathname={pathname}
							setOpenMobile={setOpenMobile}
						/>
					)
				}

				const isActive = isActiveRoute(pathname, item.href)

				return (
					<SidebarMenuItem key={item.href}>
						<SidebarMenuButton
							tooltip={item.title}
							isActive={isActive}
							size='lg'
							render={
								<Link
									href={item.href}
									onClick={() => setOpenMobile(false)}
								>
									<Icon aria-hidden='true' />
									<span className='group-data-[collapsible=icon]:hidden'>
										{item.title}
									</span>
								</Link>
							}
						/>
					</SidebarMenuItem>
				)
			})}
		</SidebarMenu>
	)
}

function SidebarToggleButton() {
	const { state, toggleSidebar } = useSidebar()
	const isCollapsed = state === 'collapsed'
	const label = isCollapsed ? 'Развернуть панель' : 'Свернуть панель'
	const Icon = isCollapsed ? PanelLeftOpen : PanelLeftClose

	return (
		<SidebarMenuButton
			size='lg'
			tooltip={label}
			aria-label={label}
			aria-expanded={!isCollapsed}
			onClick={toggleSidebar}
		>
			<Icon aria-hidden='true' />
			<div className='min-w-0 group-data-[collapsible=icon]:hidden'>
				<p className='truncate text-sm leading-5 font-medium'>
					{label}
				</p>
				<p className='text-sidebar-foreground/70 truncate text-xs leading-4'>
					Нажмите Cmd/Ctrl + B
				</p>
			</div>
		</SidebarMenuButton>
	)
}

/** Название активной школы — чтобы было видно, в какой школе работаешь. */
function SchoolName({ className }: { className: string }) {
	const organization = useActiveOrganization()

	return (
		<p className={className} title={organization?.name}>
			{/* Пока сессия грузится, держим высоту строки */}
			{organization?.name ?? '\u00a0'}
		</p>
	)
}

export function AppSidebar({ children }: { children: React.ReactNode }) {
	const pathname = usePathname()

	return (
		<SidebarProvider>
			<Sidebar collapsible='icon'>
				<SidebarHeader className='px-3 py-3 group-data-[collapsible=icon]:px-2'>
					<div className='flex h-10 items-center gap-3 rounded-md px-1 group-data-[collapsible=icon]:px-0'>
						<div className='bg-sidebar-primary text-sidebar-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-md group-data-[collapsible=icon]:size-8 [&>svg]:size-5'>
							<BookOpenCheck aria-hidden='true' />
						</div>
						<div className='min-w-0 group-data-[collapsible=icon]:hidden'>
							<p className='truncate text-sm leading-5 font-semibold'>
								EduDash
							</p>
							<SchoolName className='text-sidebar-foreground/70 truncate text-xs leading-4' />
						</div>
					</div>
				</SidebarHeader>

				<SidebarSeparator className='mx-0' />

				<SidebarContent className='px-1 py-2 group-data-[collapsible=icon]:px-0'>
					<SidebarGroup>
						<SidebarGroupLabel>Рабочая область</SidebarGroupLabel>
						<SidebarGroupContent>
							<SidebarNavigation pathname={pathname} />
						</SidebarGroupContent>
					</SidebarGroup>
				</SidebarContent>

				<SidebarFooter className='px-3 py-3 group-data-[collapsible=icon]:px-2'>
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarUserLink
								isActive={isActiveRoute(pathname, '/profile')}
							/>
						</SidebarMenuItem>
						<SidebarMenuItem>
							<SidebarToggleButton />
						</SidebarMenuItem>
						<SidebarMenuItem>
							<LogoutButton />
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarFooter>
				<SidebarRail />
			</Sidebar>

			<SidebarInset className='min-w-0'>
				<header className='bg-background/95 sticky top-0 z-20 flex h-14 items-center gap-3 border-b px-4 backdrop-blur md:hidden'>
					<SidebarTrigger />
					<div className='min-w-0'>
						<p className='truncate text-sm leading-5 font-semibold'>
							EduDash
						</p>
						<SchoolName className='text-muted-foreground truncate text-xs leading-4' />
					</div>
				</header>
				<div className='flex min-h-svh flex-1 flex-col'>
					<TeacherRouteGuard>{children}</TeacherRouteGuard>
				</div>
			</SidebarInset>
		</SidebarProvider>
	)
}
