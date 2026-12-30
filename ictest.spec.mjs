"use strict"

//@ts-check

const IS_NODE = typeof process !== 'undefined' && Boolean( process.versions?.node )

if ( IS_NODE ) { // If this is an npm console command
	const { JSDOM } = await import( 'jsdom' )
	const dom = new JSDOM( '<!doctype html><html lang="en"><head><title>Tests</title></head><body></body></html>', {
		url: 'http://localhost/'
	} )
	const globalObject = /** @type {Record<string, unknown>} */ ( globalThis )
	const windowObject = /** @type {Record<string, unknown>} */ ( dom.window )
	for ( const globalName of [ 'document', 'HTMLElement', 'HTMLScriptElement' ] ) {
		Object.defineProperty( globalObject, globalName, { configurable: true, value: windowObject[ globalName ], writable: true } )
	}
}

const runtime = await import( '@iiic/ictest' ) // package can import itself by its name, browser finds it in import map
const { Ictest, applySettings, clearSettings, group, groupClosed, it, beforeEach, afterEach, assert, expect, equal, toBeDefined,
	toBeInstanceOf, hasReadOnlyProperty, toThrow, not, toBeNullOr } = runtime

/** Everything what is exported, all of it is a part of the public interface */
const EXPORTS = [ 'Ictest', 'afterEach', 'applySettings', 'assert', 'beforeEach', 'clearSettings', 'equal', 'expect', 'group',
	'groupClosed', 'hasReadOnlyProperty', 'it', 'not', 'toBeDefined', 'toBeInstanceOf', 'toBeNullOr', 'toThrow' ]

/** @type {(fn: () => unknown) => string} text of the thrown error, or empty string when nothing was thrown */
const getErrorText = ( fn ) =>
{
	try {
		fn()
	} catch ( error ) {
		return error instanceof Error ? error.message : String( error )
	}
	return ''
}

/**
 * Failed tests have to be tested too, so they run in another instance and their output is not written into the real console
 * @type {(fn: (tested: InstanceType<typeof Ictest>) => unknown) => Promise<{ tested: InstanceType<typeof Ictest>, output: Array<string>, thrown: unknown }>}
 */
const runSeparately = async ( fn ) =>
{
	const tested = new Ictest()
	const originalConsole = globalThis.console

	/** @type {Array<string>} */
	const output = []

	/** @type {unknown} */
	let thrown = null

	tested.process = { exitCode: 0 }
	globalThis.console = /** @type {Console} */ ( /** @type {unknown} */ ( Object.fromEntries(
		[ 'log', 'error', 'group', 'groupCollapsed', 'groupEnd' ].map( ( name ) => [
			name,
			( /** @type {Array<unknown>} */ ...args ) => output.push( [ name, ...args ].join( ' ' ) ),
		] )
	) ) )
	try {
		await fn( tested )
	} catch ( error ) {
		thrown = error
	} finally {
		globalThis.console = originalConsole
	}
	return { tested, output, thrown }
}

/**
 * Runtime is tested by itself, so broken assert() could say that everything is fine. That's why these checks don't use it
 * @type {(isRight: boolean, text: string) => void}
 */
const checkWithoutRuntime = ( isRight, text ) =>
{
	if ( !isRight ) {
		throw new Error( `Results of all tests are worthless, because ${ text }` )
	}
}

checkWithoutRuntime( getErrorText( () => assert( 1 ).equal( 1 ) ) === '', 'right assertion throws an error' )
checkWithoutRuntime( getErrorText( () => assert( 1 ).equal( 2 ) ) !== '', 'wrong assertion does not throw an error' )
checkWithoutRuntime( getErrorText( () => assert( 1 ).not.equal( 1 ) ) !== '', 'wrong negated assertion does not throw an error' )

const { tested: firstTested, output: firstOutput } = await runSeparately( async ( tested ) =>
{
	await tested.it( 'right', () => tested.assert( 1 ).equal( 1 ) )
	await tested.it( 'wrong', () => tested.assert( 1 ).equal( 2 ) )
} )
checkWithoutRuntime( !IS_NODE || new Ictest().process === process, 'exit code of Node.js is not changed by failed tests' )
checkWithoutRuntime( firstTested.results.passed === 1, 'passed test is not counted' )
checkWithoutRuntime( firstTested.results.failed === 1, 'failed test is not counted' )
checkWithoutRuntime( firstTested.process.exitCode === 1, 'failed test does not change the exit code' )
checkWithoutRuntime( firstOutput.join( '|' ) === 'log ✓ right|error ✗ wrong|error Expected 2, but got 1', 'output is wrong' )

await group( 'Module', async () =>
{

	await it( 'Exports', async () =>
	{
		assert( Object.keys( runtime ).sort().join() ).equal( EXPORTS.join() )
	} )

	await it( 'Results are available for automatic runners', async () =>
	{
		const results = /** @type {{ ictestResults?: Types.IctestResults }} */ ( globalThis ).ictestResults
		assert( results?.passed ).equal( 1 )
		assert( results?.failed ).equal( 0 )
		assert( results?.failures.length ).equal( 0 )
	} )

} )

await group( 'Assertions', async () =>
{

	await it( 'equal()', async () =>
	{
		const object = {}
		assert( object ).equal( object )
		assert( undefined ).equal( undefined )
		assert( getErrorText( () => assert( 1 ).equal( 2 ) ) ).equal( 'Expected 2, but got 1' )
		assert( getErrorText( () => assert( 1 ).equal( '1' ) ) ).equal( 'Expected "1", but got 1' )
		assert( getErrorText( () => assert( null ).equal( undefined ) ) ).equal( 'Expected undefined, but got null' )
		assert( getErrorText( () => assert( {} ).equal( {} ) ) ).equal( 'Expected [object Object], but got [object Object]' )
	} )

	await it( 'not.equal()', async () =>
	{
		assert( 1 ).not.equal( 2 )
		assert( {} ).not.equal( {} )
		assert( getErrorText( () => assert( 'a' ).not.equal( 'a' ) ) ).equal( 'Expected value different from "a"' )
	} )

	await it( 'toBeDefined(), false, zero and empty string are defined, null is not', async () =>
	{
		assert( 0 ).toBeDefined()
		assert( false ).toBeDefined()
		assert( '' ).toBeDefined()
		assert( Number.NaN ).toBeDefined()
		assert( {} ).toBeDefined()
		assert( getErrorText( () => assert( undefined ).toBeDefined() ) ).equal( 'Expected defined value, but got undefined' )
		assert( getErrorText( () => assert( null ).toBeDefined() ) ).equal( 'Expected defined value, but got null' )
	} )

	await it( 'not.toBeDefined()', async () =>
	{
		assert( undefined ).not.toBeDefined()
		assert( null ).not.toBeDefined()
		assert( getErrorText( () => assert( 0 ).not.toBeDefined() ) ).equal( 'Expected undefined or null, but got 0' )
	} )

	await it( 'toBeInstanceOf()', async () =>
	{
		class Parent {}
		class Child extends Parent {}
		assert( new Child() ).toBeInstanceOf( Child )
		assert( new Child() ).toBeInstanceOf( Parent )
		assert( Parent ).toBeInstanceOf( Function )
		assert( getErrorText( () => assert( new Parent() ).toBeInstanceOf( Child ) ) ).equal( 'Expected instance of Child, but got [object Object]' )
		assert( getErrorText( () => assert( null ).toBeInstanceOf( Object ) ) ).equal( 'Expected instance of Object, but got null' )
	} )

	await it( 'toBeInstanceOf() works also with primitive values', async () =>
	{
		assert( 'text' ).toBeInstanceOf( String )
		assert( 5 ).toBeInstanceOf( Number )
		assert( false ).toBeInstanceOf( Boolean )
		assert( 5n ).toBeInstanceOf( BigInt )
		assert( Symbol( 'text' ) ).toBeInstanceOf( Symbol )
		assert( getErrorText( () => assert( '5' ).toBeInstanceOf( Number ) ) ).equal( 'Expected instance of Number, but got "5"' )
		assert( getErrorText( () => assert( 'text' ).toBeInstanceOf( Object ) ) ).equal( 'Expected instance of Object, but got "text"' )
	} )

	await it( 'not.toBeInstanceOf()', async () =>
	{
		assert( {} ).not.toBeInstanceOf( String )
		assert( undefined ).not.toBeInstanceOf( Object )
		assert( getErrorText( () => assert( 'text' ).not.toBeInstanceOf( String ) ) )
			.equal( 'Expected value which is not instance of String, but got "text"' )
	} )

	await it( 'hasReadOnlyProperty()', async () =>
	{
		class Parent
		{
			get withoutSetter () { return 1 }
			get withSetter () { return 1 }
			set withSetter ( _ ) {}
		}
		class Child extends Parent {}
		assert( new Parent() ).hasReadOnlyProperty( 'withoutSetter' )
		assert( new Child() ).hasReadOnlyProperty( 'withoutSetter' )
		assert( Object.freeze( { frozen: undefined } ) ).hasReadOnlyProperty( 'frozen' )
		assert( getErrorText( () => assert( new Child() ).hasReadOnlyProperty( 'withSetter' ) ) ).equal( 'Property "withSetter" is not read only' )
		assert( getErrorText( () => assert( { usual: 1 } ).hasReadOnlyProperty( 'usual' ) ) ).equal( 'Property "usual" is not read only' )
	} )

	await it( 'not.hasReadOnlyProperty()', async () =>
	{
		assert( { usual: undefined } ).not.hasReadOnlyProperty( 'usual' )
		assert( getErrorText( () => assert( Object.freeze( { frozen: 1 } ) ).not.hasReadOnlyProperty( 'frozen' ) ) ).equal( 'Property "frozen" is read only' )
	} )

	await it( 'Missing property is an error for hasReadOnlyProperty() and also for not.hasReadOnlyProperty()', async () =>
	{
		assert( getErrorText( () => assert( {} ).hasReadOnlyProperty( 'missing' ) ) ).equal( 'Property "missing" is not in the object' )
		assert( getErrorText( () => assert( {} ).not.hasReadOnlyProperty( 'missing' ) ) ).equal( 'Property "missing" is not in the object' )
		assert( getErrorText( () => assert( null ).not.hasReadOnlyProperty( 'toString' ) ) ).equal( 'Property "toString" is not in the object' )
		assert( getErrorText( () => assert( undefined ).not.hasReadOnlyProperty( 'toString' ) ) ).equal( 'Property "toString" is not in the object' )
	} )

	await it( 'toThrow(), three ways of writing', async () =>
	{
		const error = new Error( 'reason' )
		const broken = () => { throw error }
		assert( assert( broken ).toThrow() ).equal( error )
		assert( expect( broken ).toThrow() ).equal( error )
		assert( toThrow( broken ) ).equal( error )
		assert( getErrorText( () => assert( () => 1 ).toThrow() ) ).equal( 'Expected function to throw an error' )
		assert( getErrorText( () => toThrow( () => 1 ) ) ).equal( 'Expected function to throw an error' )
		assert( getErrorText( () => assert( 5 ).toThrow() ) ).equal( 'Expected function, but got 5' )
	} )

	await it( 'toThrow() accepts everything what can be thrown', async () =>
	{
		assert( assert( () => { throw undefined } ).toThrow() ).equal( undefined )
		assert( assert( () => { throw 'text' } ).toThrow() ).equal( 'text' )
	} )

	await it( 'not.toThrow()', async () =>
	{
		assert( () => 1 ).not.toThrow()
		not.toThrow( () => 1 )
		assert( getErrorText( () => assert( () => { throw new Error( 'reason' ) } ).not.toThrow() ) )
			.equal( 'Expected function not to throw an error, but it threw "reason"' )
		assert( getErrorText( () => assert( () => { throw undefined } ).not.toThrow() ) )
			.equal( 'Expected function not to throw an error, but it threw "undefined"' )
	} )

	await it( 'Negation is not used inside of the function tested by not.toThrow()', async () =>
	{
		assert( () => assert( 1 ).equal( 1 ) ).not.toThrow()
	} )

	await it( 'toBeNullOr', async () =>
	{
		assert( null ).toBeNullOr.equal( 1 )
		assert( null ).toBeNullOr.toBeDefined()
		assert( null ).toBeNullOr.toBeInstanceOf( String )
		assert( null ).toBeNullOr.hasReadOnlyProperty( 'missing' )
		assert( 1 ).toBeNullOr.equal( 1 )
		assert( 'text' ).toBeNullOr.toBeInstanceOf( String )
		assert( getErrorText( () => assert( 1 ).toBeNullOr.equal( 2 ) ) ).equal( 'Expected 2, but got 1' )
		assert( getErrorText( () => assert( undefined ).toBeNullOr.toBeDefined() ) ).equal( 'Expected defined value, but got undefined' )
		assert( getErrorText( () => assert( undefined ).toBeNullOr.toBeInstanceOf( String ) ) ).equal( 'Expected instance of String, but got undefined' )
		assert( getErrorText( () => assert( { usual: 1 } ).toBeNullOr.hasReadOnlyProperty( 'usual' ) ) ).equal( 'Property "usual" is not read only' )
	} )

	await it( 'Failed assertion does not change meaning of the following ones', async () =>
	{
		getErrorText( () => assert( 1 ).not.equal( 1 ) )
		assert( getErrorText( () => assert( 1 ).equal( 1 ) ) ).equal( '' )
		assert( getErrorText( () => assert( 1 ).equal( 2 ) ) ).equal( 'Expected 2, but got 1' )
		getErrorText( () => assert( 1 ).toBeNullOr.equal( 2 ) )
		assert( getErrorText( () => assert( null ).equal( 1 ) ) ).equal( 'Expected 1, but got null' )
	} )

	await it( 'Own text of the error', async () =>
	{
		const text = 'own text'
		const frozen = Object.freeze( { frozen: 1 } )
		assert( getErrorText( () => assert( 1 ).equal( 2, text ) ) ).equal( text )
		assert( getErrorText( () => assert( 1 ).not.equal( 1, text ) ) ).equal( text )
		assert( getErrorText( () => assert( null ).toBeDefined( text ) ) ).equal( text )
		assert( getErrorText( () => assert( 1 ).not.toBeDefined( text ) ) ).equal( text )
		assert( getErrorText( () => assert( 1 ).toBeInstanceOf( String, text ) ) ).equal( text )
		assert( getErrorText( () => assert( 1 ).not.toBeInstanceOf( Number, text ) ) ).equal( text )
		assert( getErrorText( () => assert( { usual: 1 } ).hasReadOnlyProperty( 'usual', text ) ) ).equal( text )
		assert( getErrorText( () => assert( {} ).hasReadOnlyProperty( 'missing', text ) ) ).equal( text )
		assert( getErrorText( () => assert( frozen ).not.hasReadOnlyProperty( 'frozen', text ) ) ).equal( text )
		assert( getErrorText( () => assert( () => 1 ).toThrow( text ) ) ).equal( text )
		assert( getErrorText( () => toThrow( () => 1, text ) ) ).equal( text )
		assert( getErrorText( () => assert( () => { throw 1 } ).not.toThrow( text ) ) ).equal( text )
		assert( getErrorText( () => assert( 1 ).toBeNullOr.equal( 2, text ) ) ).equal( text )
	} )

	await it( 'Assertions can be used also separately', async () =>
	{
		assert( Object.freeze( { frozen: 1 } ) )
		hasReadOnlyProperty( 'frozen' )
		toBeDefined()
		toBeInstanceOf( Object )
		not.equal( 5 )
		toBeNullOr.toBeInstanceOf( Object )
		assert( 5 )
		equal( 5 )
		assert( getErrorText( () => equal( 6 ) ) ).equal( 'Expected 6, but got 5' )
	} )

	await it( 'Every value can be written into text of the error', async () =>
	{
		class Example {}
		assert( Ictest.formatValue( 'two "words"' ) ).equal( '"two \\"words\\""' )
		assert( Ictest.formatValue( Example ) ).equal( 'function Example' )
		assert( Ictest.formatValue( () => 1 ) ).equal( 'anonymous function' )
		assert( Ictest.formatValue( [ 1, 2 ] ) ).equal( '1,2' )
		assert( Ictest.formatValue( Symbol( 'a' ) ) ).equal( 'Symbol(a)' )
		assert( Ictest.formatValue( Object.create( null ) ) ).equal( 'object without prototype' )
		assert( Ictest.formatValue( null ) ).equal( 'null' )
	} )

} )

await group( 'Tests', async () =>
{

	await it( 'Passed test', async () =>
	{
		const { tested, output } = await runSeparately( ( ict ) => ict.it( 'name', () => ict.assert( 1 ).equal( 1 ) ) )
		assert( output.join( '|' ) ).equal( 'log ✓ name' )
		assert( tested.process.exitCode ).equal( 0 )
		assert( tested.results.passed ).equal( 1 )
		assert( tested.results.failed ).equal( 0 )
	} )

	await it( 'Failed test', async () =>
	{
		const { tested, output } = await runSeparately( ( ict ) => ict.group( 'outer', () => ict.group( 'inner', () =>
			ict.it( 'name', () => ict.assert( 1 ).equal( 2 ) )
		) ) )
		assert( output.join( '|' ) ).equal( 'group outer|group inner|error ✗ name|error Expected 2, but got 1|groupEnd|groupEnd' )
		assert( tested.process.exitCode ).equal( 1 )
		assert( tested.results.passed ).equal( 0 )
		assert( tested.results.failed ).equal( 1 )
		assert( tested.results.failures[ 0 ].test ).equal( 'outer › inner › name' )
		assert( tested.results.failures[ 0 ].message ).equal( 'Expected 2, but got 1' )
	} )

	await it( 'Test waits for asynchronous function', async () =>
	{
		const { tested } = await runSeparately( async ( ict ) =>
		{
			await ict.it( 'right', async () => ict.assert( await Promise.resolve( 1 ) ).equal( 1 ) )
			await ict.it( 'wrong', async () => ict.assert( await Promise.resolve( 1 ) ).equal( 2 ) )
			await ict.it( 'rejected', () => Promise.reject( new Error( 'reason' ) ) )
		} )
		assert( tested.results.passed ).equal( 1 )
		assert( tested.results.failures.map( ( { message } ) => message ).join() ).equal( 'Expected 2, but got 1,reason' )
	} )

	await it( 'Anything can be thrown', async () =>
	{
		const { tested } = await runSeparately( async ( ict ) =>
		{
			await ict.it( 'text', () => { throw 'text' } )
			await ict.it( 'undefined', () => { throw undefined } )
			await ict.it( 'error without message', () => { throw new TypeError() } )
			await ict.it( 'object without prototype', () => { throw Object.create( null ) } )
		} )
		assert( tested.results.failures.map( ( { message } ) => message ).join() ).equal( 'text,undefined,TypeError,object without prototype' )
		assert( tested.process.exitCode ).equal( 4 )
	} )

	await it( 'Exit code is added to the existing one and it is never higher than one byte', async () =>
	{
		const { tested } = await runSeparately( async ( ict ) =>
		{
			ict.process.exitCode = 250
			for ( let count = 0; count < 6; count++ ) {
				await ict.it( 'wrong', () => { throw new Error( 'reason' ) } )
			}
		} )
		assert( tested.results.failed ).equal( 6 )
		assert( tested.process.exitCode ).equal( 255 )
	} )

	await it( 'Failed test changes the exit code also when nothing has set it before', async () =>
	{
		const { tested } = await runSeparately( async ( ict ) =>
		{
			ict.process = {}
			await ict.it( 'wrong', () => { throw new Error( 'reason' ) } )
		} )
		assert( tested.process.exitCode ).equal( 1 )
	} )

} )

await group( 'Hooks', async () =>
{

	await it( 'Hooks go from the outer group to the inner one, and back after the test', async () =>
	{

		/** @type {Array<string>} */
		const calls = []

		await runSeparately( async ( ict ) =>
		{
			ict.beforeEach( () => calls.push( 'before all' ) )
			ict.afterEach( () => calls.push( 'after all' ) )
			await ict.group( 'outer', async () =>
			{
				ict.beforeEach( () => calls.push( 'before outer' ) )
				ict.afterEach( async () => calls.push( 'after outer' ) )
				await ict.group( 'inner', async () =>
				{
					ict.beforeEach( async () => calls.push( 'before inner' ) )
					ict.afterEach( () => calls.push( 'after inner' ) )
					await ict.it( 'first', () => calls.push( 'first' ) )
				} )
			} )
			await ict.it( 'second', () => calls.push( 'second' ) )
		} )
		assert( calls.join() ).equal( 'before all,before outer,before inner,first,after inner,after outer,after all,before all,second,after all' )
	} )

	await it( 'Hooks after a failed test are called too', async () =>
	{

		/** @type {Array<string>} */
		const calls = []

		const { tested } = await runSeparately( async ( ict ) =>
		{
			ict.afterEach( () => calls.push( 'after' ) )
			await ict.it( 'wrong', () => { throw new Error( 'reason' ) } )
		} )
		assert( calls.join() ).equal( 'after' )
		assert( tested.results.failed ).equal( 1 )
	} )

	await it( 'Broken hook is a failure of the test, other hooks and tests continue', async () =>
	{

		/** @type {Array<string>} */
		const calls = []

		const { tested, thrown } = await runSeparately( async ( ict ) =>
		{
			ict.afterEach( () => calls.push( 'after' ) )
			await ict.group( 'before', async () =>
			{
				ict.beforeEach( () => { throw new Error( 'broken before' ) } )
				await ict.it( 'first', () => calls.push( 'first' ) )
			} )
			await ict.group( 'after', async () =>
			{
				ict.afterEach( () => { throw new Error( 'broken after' ) } )
				await ict.it( 'second', () => calls.push( 'second' ) )
				await ict.it( 'third', () => { throw new Error( 'reason' ) } )
			} )
		} )
		assert( thrown ).equal( null )
		assert( calls.join() ).equal( 'after,second,after,after' )
		assert( tested.results.passed ).equal( 0 )
		assert( tested.results.failures.map( ( { message } ) => message ).join( '|' ) ).equal( 'broken before|broken after|reason\nbroken after' )
	} )

} )

await group( 'Groups', async () =>
{

	await it( 'Open and collapsed group', async () =>
	{
		const { output } = await runSeparately( async ( ict ) =>
		{
			await ict.group( 'open', () => ict.it( 'first', () => 1 ) )
			await ict.groupClosed( 'closed', () => ict.it( 'second', () => 1 ) )
		} )
		assert( output.join( '|' ) ).equal( 'group open|log ✓ first|groupEnd|groupCollapsed closed|log ✓ second|groupEnd' )
	} )

	await it( 'Collapsed group is opened by the first failed test in it', async () =>
	{
		const { output } = await runSeparately( ( ict ) => ict.groupClosed( 'closed', async () =>
		{
			await ict.it( 'first', () => { throw new Error( 'reason' ) } )
			await ict.it( 'second', () => { throw new Error( 'reason' ) } )
		} ) )
		assert( output.join( '|' ) ).equal(
			'groupCollapsed closed|groupEnd|group closed|error ✗ first|error reason|error ✗ second|error reason|groupEnd'
		)
	} )

	await it( 'Failure is visible also when only the outer group is collapsed', async () =>
	{
		const { output } = await runSeparately( ( ict ) => ict.group( 'open', () => ict.groupClosed( 'closed', () => ict.group( 'inner', () =>
			ict.it( 'name', () => { throw new Error( 'reason' ) } )
		) ) ) )
		assert( output.join( '|' ) ).equal( [
			'group open', 'groupCollapsed closed', 'group inner',
			'groupEnd', 'groupEnd', 'group closed', 'group inner', 'error ✗ name', 'error reason',
			'groupEnd', 'groupEnd', 'groupEnd',
		].join( '|' ) )
	} )

	await it( 'Error outside of tests is not hidden, the group is closed', async () =>
	{
		const error = new Error( 'reason' )
		const { tested, output, thrown } = await runSeparately( ( ict ) => ict.groupClosed( 'closed', () => { throw error } ) )
		assert( thrown ).equal( error )
		assert( tested.groupStack.length ).equal( 0 )
		assert( output.join( '|' ) ).equal( 'groupCollapsed closed|groupEnd|group closed|groupEnd' )
	} )

} )

await groupClosed( 'Settings in the document', async () =>
{

	const id = 'ictest-example-settings'

	beforeEach( () => applySettings( id, { a: '<b>&amp;</b>' } ) )
	afterEach( () => clearSettings( id ) )

	await it( 'applySettings()', async () =>
	{
		const element = document.getElementById( id )
		assert( element ).toBeInstanceOf( HTMLScriptElement )
		assert( element?.getAttribute( 'type' ) ).equal( 'application/json' )
		assert( JSON.parse( element?.textContent ?? '' ).a ).equal( '<b>&amp;</b>' )
	} )

	await it( 'applySettings() replaces previous settings', async () =>
	{
		applySettings( id, { a: 2 } )
		assert( document.querySelectorAll( `[id="${ id }"]` ).length ).equal( 1 )
		assert( document.getElementById( id )?.textContent ).equal( '{"a":2}' )
	} )

	await it( 'clearSettings()', async () =>
	{
		clearSettings( id )
		assert( document.getElementById( id ) ).equal( null )
		clearSettings( id ) // nothing to remove is not an error
	} )

} )

if ( IS_NODE ) {
	await group( 'Package in Node.js', async () =>
	{
		const { spawnSync } = await import( 'node:child_process' )
		const { readFile } = await import( 'node:fs/promises' )

		/** @type {(testCode: string) => { status: number | null, stdout: string, stderr: string }} */
		const runInNewProcess = ( testCode ) => spawnSync( process.execPath, [
			'--input-type=module',
			'--eval',
			`import { group, it, assert } from ${ JSON.stringify( import.meta.resolve( '@iiic/ictest' ) ) }\n${ testCode }`,
		], { encoding: 'utf8' } )

		await it( 'Passed tests end with zero', async () =>
		{
			const { status, stdout, stderr } = runInNewProcess( 'await group( "a", () => it( "right", () => assert( 1 ).equal( 1 ) ) )' )
			assert( stdout ).equal( 'a\n  ✓ right\n' )
			assert( stderr ).equal( '' )
			assert( status ).equal( 0 )
		} )

		await it( 'Exit code is number of failed tests', async () =>
		{
			const { status, stderr } = runInNewProcess( 'for ( const name of [ "a", "b" ] ) { await it( name, () => assert( 1 ).equal( 2 ) ) }' )
			assert( stderr ).equal( '✗ a\nExpected 2, but got 1\n✗ b\nExpected 2, but got 1\n' )
			assert( status ).equal( 2 )
		} )

		await it( 'Type declarations describe the same exports', async () =>
		{
			const declarations = await readFile( new URL( './ictest.d.mts', import.meta.url ), 'utf8' )
			const declared = declarations.split( 'export declare const ' ).slice( 1 ).map( ( text ) => text.slice( 0, text.indexOf( ':' ) ) )
			assert( declared.sort().join() ).equal( EXPORTS.join() )
		} )

	} )
}
