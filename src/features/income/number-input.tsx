import { Input } from '@/components/ui/input'

/** Number field for react-hook-form: an empty input is undefined, not 0. */
export function NumberInput({
	value,
	onChange,
	...props
}: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> & {
	value: number | undefined
	onChange: (value: number | undefined) => void
}) {
	return (
		<Input
			{...props}
			type='number'
			value={value ?? ''}
			onChange={event => {
				const next = event.target.value
				onChange(next === '' ? undefined : Number(next))
			}}
			className='h-10'
		/>
	)
}
