"use strict"

//@ts-check

/**
 * @file check-integrity.mjs
 * @description CI check: every `sha256-…` / `sha384-…` / `sha512-…` hash written in HTML and Markdown files must match
 * the current content of the file referenced on the same line ( importmap `integrity` or `integrity=""` attribute ).
 * Also checks that version in package.json is the same as in all other files where it is written.
 * Usage: `node .github/scripts/check-integrity.mjs` ( run `npm ci` first, some hashes point into node_modules )
 */

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..', '..' )
const CHECKED_EXTENSIONS = [ '.html', '.md' ]
const HASH_ALGORITHMS = [ 'sha256', 'sha384', 'sha512' ]
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='
const VERSION_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789.-'
const PATH_END_CHARS = [ '?', '#', '"', '\'', '&', ' ', '`', '<', ')' ]

/** Examples for other projects use path to the installed package, here it is the root folder */
const OWN_PACKAGE_PATH = './node_modules/@iiic/ictest/'

/** Line in README.md with hash of the important file, but without its path */
const MAIN_FILE_HASH_MARKER = '- integrity check:'
const MAIN_FILE_PATH = './ictest.mjs'

/** @type {Record<string, Array<string>>} files with version of the package, and texts which are right before it */
const VERSION_MARKERS = {
	'ictest.mjs': [ '@version ' ],
	'ictest.d.mts': [ '@version ' ],
	'ictest.globals.d.ts': [ '@version ' ],
	'README.md': [ '- version: `', 'ictest.mjs?v=' ],
	'tests-runner.html': [ 'ictest.mjs?v=' ],
}

/** @type {(fileName: string) => boolean} */
const isCheckedFile = ( fileName ) => CHECKED_EXTENSIONS.some( ( extension ) => fileName.endsWith( extension ) )

/** @type {() => Array<string>} */
const listCheckedFiles = () => readdirSync( ROOT, { withFileTypes: true } )
	.filter( ( entry ) => entry.isFile() && isCheckedFile( entry.name ) )
	.map( ( entry ) => join( ROOT, entry.name ) )

/** @type {(text: string, start: number, allowedChars: string) => string} */
const readValue = ( text, start, allowedChars ) =>
{
	let end = start
	while ( end < text.length && allowedChars.includes( text[ end ] ) ) {
		end++
	}
	return text.slice( start, end )
}

/** @type {(linePart: string) => string} */
const findReferencedPath = ( linePart ) =>
{
	if ( linePart.startsWith( MAIN_FILE_HASH_MARKER ) ) {
		return MAIN_FILE_PATH
	}
	const pathStart = linePart.lastIndexOf( './' )
	if ( pathStart === -1 ) {
		return ''
	}
	const endPositions = PATH_END_CHARS
		.map( ( char ) => linePart.indexOf( char, pathStart ) )
		.filter( ( position ) => position !== -1 )
	const path = linePart.slice( pathStart, endPositions.length ? Math.min( ...endPositions ) : linePart.length )
	return path.startsWith( OWN_PACKAGE_PATH ) ? './' + path.slice( OWN_PACKAGE_PATH.length ) : path
}

/** @type {(filePath: string, algorithm: string) => string} */
const computeHash = ( filePath, algorithm ) => createHash( algorithm ).update( readFileSync( filePath ) ).digest( 'base64' )

/**
 * @description finds all hashes on one line and returns list of problems
 * @type {(line: string, lineNumber: number, sourceFile: string) => Array<string>}
 */
const checkLine = ( line, lineNumber, sourceFile ) =>
{
	/** @type {Array<string>} */
	const problems = []
	for ( const algorithm of HASH_ALGORITHMS ) {
		const prefix = algorithm + '-'
		let position = line.indexOf( prefix )
		while ( position !== -1 ) {
			const expected = readValue( line, position + prefix.length, BASE64_CHARS )
			const referencedPath = findReferencedPath( line.slice( 0, position ) )
			const location = `${ relative( ROOT, sourceFile ) }:${ lineNumber }`
			if ( referencedPath && expected ) {
				const absolutePath = join( dirname( sourceFile ), referencedPath )
				if ( !existsSync( absolutePath ) ) {
					problems.push( `${ location } file ${ referencedPath } does not exist` )
				} else {
					const actual = computeHash( absolutePath, algorithm )
					if ( actual !== expected ) {
						problems.push( `${ location } ${ referencedPath }: expected ${ prefix }${ expected }, actual ${ prefix }${ actual }` )
					}
				}
			}
			position = line.indexOf( prefix, position + prefix.length )
		}
	}
	return problems
}

/** @type {(sourceFile: string) => Array<string>} */
const checkFile = ( sourceFile ) => readFileSync( sourceFile, 'utf8' )
	.split( '\n' )
	.flatMap( ( line, index ) => checkLine( line, index + 1, sourceFile ) )

/** @type {(fileName: string, marker: string) => Array<string>} all versions written in the file after the marker */
const findVersions = ( fileName, marker ) => readFileSync( join( ROOT, fileName ), 'utf8' )
	.split( marker )
	.slice( 1 )
	.map( ( text ) => readValue( text, 0, VERSION_CHARS ) )

/** @type {() => Array<string>} */
const checkVersions = () =>
{
	const packageVersion = JSON.parse( readFileSync( join( ROOT, 'package.json' ), 'utf8' ) ).version
	return Object.entries( VERSION_MARKERS )
		.flatMap( ( [ fileName, markers ] ) => markers.map( ( marker ) => ( { fileName, marker, versions: findVersions( fileName, marker ) } ) ) )
		.filter( ( { versions } ) => !versions.length || versions.some( ( version ) => version !== packageVersion ) )
		.map( ( { fileName, marker, versions } ) =>
			`${ fileName } "${ marker }" is followed by "${ versions.join() }", but package.json version is "${ packageVersion }"`
		)
}

const problems = [ ...listCheckedFiles().flatMap( checkFile ), ...checkVersions() ]

if ( problems.length ) {
	for ( const problem of problems ) {
		console.error( `✗ ${ problem }` )
	}
	process.exitCode = 1
} else {
	console.log( '✓ all integrity hashes and versions match' )
}
