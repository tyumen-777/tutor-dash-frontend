'use client'

import ErrorPage, { type ErrorPageProps } from './error'
import { ibmPlexMono } from './fonts'
import './globals.css'

/** Сбой в корневом layout: страница рисует документ целиком сама. */
export default function GlobalError(props: ErrorPageProps) {
	return (
		<html
			lang='ru'
			className={`${ibmPlexMono.variable} h-full antialiased`}
		>
			<body className='flex min-h-full flex-col'>
				<title>Ошибка — EduDash</title>
				<ErrorPage {...props} />
			</body>
		</html>
	)
}
