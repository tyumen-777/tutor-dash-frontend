import type { Metadata } from 'next'
import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { AuthShell } from '@/features/auth/components/auth-shell'
import {
	authCardClassName,
	authPrimaryButtonClassName
} from '@/features/auth/components/auth-styles'

export const metadata: Metadata = {
	title: 'Страница не найдена — EduDash'
}

const slotClassName =
	'flex h-20 items-center justify-center rounded-md border text-4xl font-semibold'

/** «404» в виде трёх ячеек расписания: средняя пустует. */
function EmptySlot() {
	return (
		<div className='mb-5 grid grid-cols-3 gap-2' aria-hidden='true'>
			<span
				className={`${slotClassName} border-[#C9D6CC] bg-[#E4EEE7] text-[#1F5A3D]`}
			>
				4
			</span>
			<span
				className={`${slotClassName} border-dashed border-[#7E9B88] bg-[#FBFCF8] text-[#7E9B88]`}
			>
				0
			</span>
			<span
				className={`${slotClassName} border-[#C9D6CC] bg-[#E4EEE7] text-[#1F5A3D]`}
			>
				4
			</span>
		</div>
	)
}

export default function NotFound() {
	return (
		<AuthShell>
			<Card className={authCardClassName}>
				<CardHeader className='px-5 sm:px-7'>
					<EmptySlot />
					<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
						<h1>Страница не найдена</h1>
					</CardTitle>
					<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
						Возможно, в адресе опечатка или страницу удалили.
					</CardDescription>
				</CardHeader>

				<CardContent className='px-5 sm:px-7'>
					{/* «/» сам отправит на вход или в кабинет преподавателя */}
					<Link
						href='/'
						className={buttonVariants({
							className: authPrimaryButtonClassName
						})}
					>
						На главную
					</Link>
				</CardContent>
			</Card>
		</AuthShell>
	)
}
