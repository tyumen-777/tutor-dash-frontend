'use client'

import {
	type ColumnDef,
	type ColumnFiltersState,
	type PaginationState,
	type RowData,
	type SortingState,
	functionalUpdate,
	useTable
} from '@tanstack/react-table'
import * as React from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'

import { type DataTableFeatures, features } from '@/lib/data-table-features'

/**
 * Состояние таблицы, которую листает, сортирует и фильтрует сервер.
 * Таблица только показывает пришедшую страницу и сообщает о действиях.
 */
export interface DataTableServerState {
	/** Сколько всего записей подходит под фильтры. */
	rowCount: number
	pagination: PaginationState
	onPaginationChange: (pagination: PaginationState) => void
	sorting: SortingState
	onSortingChange: (sorting: SortingState) => void
	search: string
	onSearchChange: (search: string) => void
}

interface DataTableProps<TData extends RowData> {
	columns: ColumnDef<DataTableFeatures, TData>[]
	data: TData[]
	searchColumn: string
	searchPlaceholder: string
	toolbar?: React.ReactNode
	emptyMessage?: React.ReactNode
	/** Строк на странице. По умолчанию 10. Не используется вместе с `server`. */
	pageSize?: number
	/** Варианты для выпадающего списка «Строк на странице». */
	pageSizeOptions?: number[]
	/** Пагинация, сортировка и поиск на сервере. */
	server?: DataTableServerState
	/** Стабильный id строки — нужен для `highlightRowId`. */
	getRowId?: (row: TData) => string
	/**
	 * Строка, которую нужно ненадолго подсветить. Без `server` таблица ещё
	 * и переключается на её страницу (с учётом сортировки и поиска); с
	 * `server` нужную страницу выбирает вызывающий.
	 */
	highlightRowId?: string | null
}

export function DataTable<TData extends RowData>({
	columns,
	data,
	searchColumn,
	searchPlaceholder,
	toolbar,
	emptyMessage = 'Ничего не найдено.',
	pageSize = 10,
	pageSizeOptions,
	server,
	getRowId,
	highlightRowId
}: DataTableProps<TData>) {
	const [localSorting, setLocalSorting] = React.useState<SortingState>([])
	const [columnFilters, setColumnFilters] =
		React.useState<ColumnFiltersState>([])
	const [localPagination, setLocalPagination] =
		React.useState<PaginationState>({ pageIndex: 0, pageSize })

	const sorting = server?.sorting ?? localSorting
	const pagination = server?.pagination ?? localPagination

	const table = useTable({
		features,
		data,
		columns,
		getRowId: getRowId ? row => getRowId(row) : undefined,
		manualPagination: !!server,
		manualSorting: !!server,
		manualFiltering: !!server,
		rowCount: server?.rowCount,
		// Страницу сбрасываем сами (при поиске), иначе перезагрузка данных
		// после добавления записи уводит на первую страницу
		autoResetPageIndex: false,
		onSortingChange: updater =>
			server
				? server.onSortingChange(
						functionalUpdate(updater, server.sorting)
					)
				: setLocalSorting(updater),
		onColumnFiltersChange: setColumnFilters,
		onPaginationChange: updater =>
			server
				? server.onPaginationChange(
						functionalUpdate(updater, server.pagination)
					)
				: setLocalPagination(updater),
		state: {
			sorting,
			columnFilters,
			pagination
		}
	})

	const searchValue = server
		? server.search
		: ((table.getColumn(searchColumn)?.getFilterValue() as string) ?? '')

	function handleSearchChange(value: string) {
		if (server) {
			server.onSearchChange(value)
			return
		}
		table.getColumn(searchColumn)?.setFilterValue(value)
		table.setPageIndex(0)
	}

	const rowCount = table.getRowCount()
	const pageCount = table.getPageCount()

	// После удаления записей текущая страница может оказаться пустой
	React.useEffect(() => {
		if (pageCount > 0 && pagination.pageIndex >= pageCount) {
			table.setPageIndex(pageCount - 1)
		}
	}, [pageCount, pagination.pageIndex, table])

	const handledHighlightId = React.useRef<string | null>(null)

	React.useEffect(() => {
		if (
			server ||
			!highlightRowId ||
			handledHighlightId.current === highlightRowId
		) {
			return
		}
		// Строка ещё не пришла с сервера — дождёмся следующих данных
		const loaded = table
			.getCoreRowModel()
			.rows.some(row => row.id === highlightRowId)
		if (!loaded) return

		const index = table
			.getPrePaginatedRowModel()
			.rows.findIndex(row => row.id === highlightRowId)
		if (index === -1) {
			// Строку скрывает поиск — сбрасываем его, эффект сработает снова
			table.getColumn(searchColumn)?.setFilterValue(undefined)
			return
		}

		handledHighlightId.current = highlightRowId
		table.setPageIndex(Math.floor(index / pagination.pageSize))
	}, [
		highlightRowId,
		data,
		columnFilters,
		sorting,
		pagination.pageSize,
		searchColumn,
		server,
		table
	])

	const firstShown = rowCount
		? pagination.pageIndex * pagination.pageSize + 1
		: 0
	const lastShown = Math.min(
		(pagination.pageIndex + 1) * pagination.pageSize,
		rowCount
	)

	return (
		<div>
			<div className='flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between'>
				<Input
					placeholder={searchPlaceholder}
					value={searchValue}
					onChange={event => handleSearchChange(event.target.value)}
					className='max-w-sm'
				/>
				{toolbar}
			</div>
			<div className='overflow-hidden rounded-md border'>
				<Table>
					<TableHeader>
						{table.getHeaderGroups().map(headerGroup => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map(header => {
									return (
										<TableHead key={header.id}>
											{header.isPlaceholder ? null : (
												<table.FlexRender
													header={header}
												/>
											)}
										</TableHead>
									)
								})}
							</TableRow>
						))}
					</TableHeader>
					<TableBody>
						{table.getRowModel().rows?.length ? (
							table.getRowModel().rows.map(row => (
								<TableRow
									key={row.id}
									data-state={
										row.getIsSelected() && 'selected'
									}
									// Подсветка — разовая CSS-анимация, гаснет сама
									className={
										row.id === highlightRowId
											? 'animate-row-flash'
											: undefined
									}
								>
									{row.getVisibleCells().map(cell => (
										<TableCell key={cell.id}>
											<table.FlexRender cell={cell} />
										</TableCell>
									))}
								</TableRow>
							))
						) : (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className='h-24 text-center'
								>
									{emptyMessage}
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>
			<div className='flex flex-wrap items-center justify-between gap-2 py-4'>
				<div className='flex flex-wrap items-center gap-4'>
					<p className='text-muted-foreground text-sm'>
						{rowCount
							? `Показано ${firstShown}–${lastShown} из ${rowCount}`
							: null}
					</p>
					{pageSizeOptions &&
					rowCount > Math.min(...pageSizeOptions) ? (
						<div className='flex items-center gap-2'>
							<span className='text-muted-foreground text-sm'>
								Строк на странице
							</span>
							<Select
								items={pageSizeOptions.map(size => ({
									label: String(size),
									value: String(size)
								}))}
								value={String(pagination.pageSize)}
								onValueChange={value => {
									if (value === null) return
									table.setPagination({
										pageIndex: 0,
										pageSize: Number(value)
									})
								}}
							>
								<SelectTrigger
									aria-label='Строк на странице'
									size='sm'
									className='w-20'
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent alignItemWithTrigger={false}>
									<SelectGroup>
										{pageSizeOptions.map(size => (
											<SelectItem
												key={size}
												value={String(size)}
											>
												{size}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
					) : null}
				</div>
				{pageCount > 1 ? (
					<div className='flex items-center gap-2'>
						<span className='text-muted-foreground text-sm'>
							Стр. {pagination.pageIndex + 1} из {pageCount}
						</span>
						<Button
							variant='outline'
							size='sm'
							onClick={() => table.previousPage()}
							disabled={!table.getCanPreviousPage()}
						>
							Назад
						</Button>
						<Button
							variant='outline'
							size='sm'
							onClick={() => table.nextPage()}
							disabled={!table.getCanNextPage()}
						>
							Вперед
						</Button>
					</div>
				) : null}
			</div>
		</div>
	)
}
