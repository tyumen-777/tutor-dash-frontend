'use client'

import { type ReactNode, useState } from 'react'

import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList
} from '@/components/ui/combobox'

import { useDebouncedValue } from '@/hooks/use-debounced-value'

import { useStudentSearch } from './api/use-students'
import { getStudentFullName } from './format'
import type { StudentResponse } from '@/api/generated/models'

const SEARCH_DELAY_MS = 300

interface StudentComboboxProps {
	id?: string
	value: StudentResponse | null
	onValueChange: (student: StudentResponse | null) => void
	invalid?: boolean
	/** Искать и среди учеников в архиве. */
	includeArchived?: boolean
	/** Дополнительное содержимое строки списка справа от ФИО. */
	renderMeta?: (student: StudentResponse) => ReactNode
}

/**
 * Выбор ученика с поиском на сервере: подходит для школы с любым числом
 * учеников, а не только для первых загруженных.
 */
export function StudentCombobox({
	id,
	value,
	onValueChange,
	invalid,
	includeArchived,
	renderMeta
}: StudentComboboxProps) {
	// Форма может открыться с уже выбранным учеником
	const [inputValue, setInputValue] = useState(() =>
		value ? getStudentFullName(value) : ''
	)
	// Когда в поле стоит ФИО выбранного ученика, это не поиск — показываем
	// весь список, чтобы можно было выбрать другого
	const query =
		value && inputValue === getStudentFullName(value)
			? ''
			: inputValue.trim()
	const debouncedQuery = useDebouncedValue(query, SEARCH_DELAY_MS)
	const students = useStudentSearch(
		query ? debouncedQuery : '',
		includeArchived
	)

	const found = students.data?.items ?? []
	// Без поиска выбранный ученик стоит в списке, даже если его нет среди
	// первых найденных; при поиске показываем только совпадения
	const items =
		value && !query && !found.some(student => student.id === value.id)
			? [value, ...found]
			: found
	const hiddenCount = Math.max(0, (students.data?.total ?? 0) - found.length)

	return (
		<Combobox<StudentResponse>
			items={items}
			// Фильтрует сервер
			filter={null}
			value={value}
			onValueChange={onValueChange}
			inputValue={inputValue}
			onInputValueChange={setInputValue}
			itemToStringLabel={getStudentFullName}
			itemToStringValue={student => student.id}
			isItemEqualToValue={(item, selected) => item.id === selected.id}
		>
			<ComboboxInput
				id={id}
				placeholder={
					students.isPending ? 'Загрузка…' : 'ФИО, телефон или email'
				}
				aria-invalid={invalid}
				className='h-10 w-full'
			/>
			<ComboboxContent>
				<ComboboxEmpty>
					{students.isPending || students.isFetching
						? 'Ищем…'
						: 'Ничего не найдено'}
				</ComboboxEmpty>
				<ComboboxList>
					{(student: StudentResponse) => (
						<ComboboxItem key={student.id} value={student}>
							<span className='flex-1'>
								{getStudentFullName(student)}
							</span>
							{renderMeta?.(student)}
						</ComboboxItem>
					)}
				</ComboboxList>
				{hiddenCount > 0 ? (
					<p className='text-muted-foreground px-3 py-2 text-xs'>
						Ещё {hiddenCount} — уточните поиск
					</p>
				) : null}
			</ComboboxContent>
		</Combobox>
	)
}
