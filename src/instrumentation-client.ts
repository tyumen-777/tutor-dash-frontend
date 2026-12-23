// Консольные команды `$d` — только для разработки: в production-сборку
// этот импорт не попадает.
if (process.env.NODE_ENV === 'development') {
	void import('@/lib/dev-console')
}
