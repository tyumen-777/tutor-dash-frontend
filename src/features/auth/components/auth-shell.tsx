import { AuthBrand } from './auth-brand'

/** Centered layout of the public auth pages. */
export function AuthShell({ children }: { children: React.ReactNode }) {
	return (
		<main className='flex min-h-dvh items-center justify-center bg-[#F7F8F3] px-5 py-8 text-[#101319] sm:px-8'>
			<div className='mx-auto w-full max-w-md'>
				<AuthBrand />
				{children}
			</div>
		</main>
	)
}
