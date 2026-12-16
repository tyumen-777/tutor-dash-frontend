import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@/components/ui/card'

import { cn } from '@/lib/utils'

import { AuthShell } from '@/features/auth/components/auth-shell'
import { authCardClassName } from '@/features/auth/components/auth-styles'

/** Код ответа в виде трёх ячеек расписания: средняя пустует. */
function CodeSlots({ code }: { code: string }) {
	return (
		<div className='mb-5 grid grid-cols-3 gap-2' aria-hidden='true'>
			{Array.from(code, (digit, index) => (
				<span
					key={index}
					className={cn(
						'flex h-20 items-center justify-center rounded-md border text-4xl font-semibold',
						index === 1
							? 'border-dashed border-[#7E9B88] bg-[#FBFCF8] text-[#7E9B88]'
							: 'border-[#C9D6CC] bg-[#E4EEE7] text-[#1F5A3D]'
					)}
				>
					{digit}
				</span>
			))}
		</div>
	)
}

/** Full-screen page for 404 and unexpected errors; children are the actions. */
export function StatusPage({
	code,
	title,
	description,
	children
}: {
	code: string
	title: string
	description: string
	children: React.ReactNode
}) {
	return (
		<AuthShell>
			<Card className={authCardClassName}>
				<CardHeader className='px-5 sm:px-7'>
					<CodeSlots code={code} />
					<CardTitle className='text-2xl leading-8 font-semibold tracking-normal'>
						<h1>{title}</h1>
					</CardTitle>
					<CardDescription className='mt-1 text-sm leading-6 text-[#5D665B]'>
						{description}
					</CardDescription>
				</CardHeader>

				<CardContent className='grid gap-3 px-5 sm:px-7'>
					{children}
				</CardContent>
			</Card>
		</AuthShell>
	)
}
