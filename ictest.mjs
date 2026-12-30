"use strict"

//@ts-check

/**
 * @class
 * @description internal part, not for exporting
 * @file ictest.mjs
 * @implements {Classes.IctestInternal}
 */
class IctestInternal
{

	/** Exit code of a process is only one byte long, so for example 256 failed tests would look like a success */
	static #MAXIMAL_EXIT_CODE = 255

	/** `'text' instanceof String` is false, so primitive values are compared by their type ( result of typeof ) */
	static #CLASSES_OF_PRIMITIVES = new Map( /** @type {Array<[ string, Function ]>} */ ( [
		[ 'string', String ],
		[ 'number', Number ],
		[ 'boolean', Boolean ],
		[ 'bigint', BigInt ],
		[ 'symbol', Symbol ],
	] ) )

	/** @type {Classes.IctestInternal['process']} */
	process = /** @type {{ process?: Types.IctestProcess }} */ ( globalThis ).process ?? { exitCode: 0 }

	/** @type {Classes.IctestInternal['results']} */
	results = {
		passed: 0,
		failed: 0,
		failures: [],
	}

	/** @type {Classes.IctestInternal['asserted']} */
	asserted = undefined

	/** @type {Classes.IctestInternal['groupStack']} */
	groupStack = []

	/** @type {Classes.IctestInternal['beforeEachHooks']} */
	beforeEachHooks = []

	/** @type {Classes.IctestInternal['afterEachHooks']} */
	afterEachHooks = []

	/** @type {typeof Classes.IctestInternal.formatValue} */
	static formatValue ( value )
	{
		if ( typeof value === 'string' ) {
			return JSON.stringify( value )
		}
		if ( typeof value === 'function' ) { // String() would return the whole source code
			return value.name === '' ? 'anonymous function' : `function ${ value.name }`
		}
		const isWithoutPrototype = typeof value === 'object' && value !== null && !( 'toString' in value )
		return isWithoutPrototype ? 'object without prototype' : String( value ) // String() would throw an error
	}

	/** @type {typeof Classes.IctestInternal.getErrorMessage} */
	static getErrorMessage ( error )
	{
		if ( error instanceof Error && error.message !== '' ) {
			return error.message
		}
		return typeof error === 'string' ? error : IctestInternal.formatValue( error )
	}

	/** @type {typeof Classes.IctestInternal.isInstance} */
	static isInstance ( value, type )
	{
		return value instanceof type || IctestInternal.#CLASSES_OF_PRIMITIVES.get( typeof value ) === type
	}

	/** @type {typeof Classes.IctestInternal.findPropertyDescriptor} */
	static findPropertyDescriptor ( value, propertyName )
	{

		/** @type {?Object} */
		let owner = value === null || value === undefined ? null : Object( value )

		loopThroughPrototypes:
		while ( owner !== null ) {
			const descriptor = Reflect.getOwnPropertyDescriptor( owner, propertyName )
			if ( descriptor ) {
				return descriptor
			}
			owner = Reflect.getPrototypeOf( owner )
		}
		return null
	}

	/** @type {typeof Classes.IctestInternal.runInOrder} */
	static async runInOrder ( callbacks )
	{
		try {
			loopThroughCallbacks:
			for ( const callback of callbacks ) {
				await callback()
			}
			return []
		} catch ( error ) {
			return [ error ]
		}
	}

	/** @type {Classes.IctestInternal['createGroup']} */
	async createGroup ( name, fn, isCollapsed )
	{
		this.groupStack.push( {
			name,
			isCollapsed,
			beforeEachHooks: [],
			afterEachHooks: [],
		} )
		if ( isCollapsed ) {
			console.groupCollapsed( name )
		} else {
			console.group( name )
		}
		try {
			await fn()
		} catch ( error ) { // something outside of tests is broken, so it is not possible to continue
			this.openCollapsedGroups()
			throw error
		} finally {
			console.groupEnd()
			this.groupStack.pop()
		}
	}

	/** @type {Classes.IctestInternal['openCollapsedGroups']} */
	openCollapsedGroups ()
	{
		const firstCollapsed = this.groupStack.findIndex( ( { isCollapsed } ) => isCollapsed )
		if ( firstCollapsed === -1 ) {
			return
		}
		const reopenedGroups = this.groupStack.slice( firstCollapsed )
		reopenedGroups.forEach( () => console.groupEnd() )

		loopThroughReopenedGroups:
		for ( const group of reopenedGroups ) {
			console.group( group.name )
			group.isCollapsed = false
		}
	}

	/** @type {Classes.IctestInternal['reportSuccess']} */
	reportSuccess ( description )
	{
		this.results.passed++
		console.log( `✓ ${ description }` )
	}

	/** @type {Classes.IctestInternal['reportFailure']} */
	reportFailure ( description, path, errors )
	{
		const message = errors.map( IctestInternal.getErrorMessage ).join( '\n' )
		const exitCode = Number.isInteger( this.process.exitCode ) ? Number( this.process.exitCode ) : 0
		this.results.failed++
		this.results.failures.push( { test: path, message } )
		this.process.exitCode = Math.min( exitCode + 1, IctestInternal.#MAXIMAL_EXIT_CODE )
		this.openCollapsedGroups()
		console.error( `✗ ${ description }` )
		console.error( message )
	}

}

/**
 * @class
 * @extends IctestInternal
 * @implements {Classes.Ictest}
 * @version 1.0.0
 * @since Q4 2026
 * @file ictest.mjs
 * @license CC-BY-SA-4.0
 * @author ic (https://iiic.dev/)
 * @description runs unit tests and writes their results into console
 * @see {@link https://github.com/iiic/ictest|GitHub}
 */
class Ictest extends IctestInternal
{

	/** @type {Classes.Ictest['applySettings']} */
	applySettings = ( elementId, settingsContent ) =>
	{
		const settingsElement = document.createElement( 'script' )
		this.clearSettings( elementId )
		settingsElement.type = 'application/json'
		settingsElement.id = elementId
		settingsElement.appendChild( document.createTextNode( JSON.stringify( settingsContent ) ) )
		document.body.appendChild( settingsElement )
	}

	/** @type {Classes.Ictest['clearSettings']} */
	clearSettings = ( elementId ) =>
	{
		document.getElementById( elementId )?.remove()
	}

	/** @type {Classes.Ictest['group']} */
	group = ( name, fn ) => this.createGroup( name, fn, false )

	/** @type {Classes.Ictest['groupClosed']} */
	groupClosed = ( name, fn ) => this.createGroup( name, fn, true )

	/** @type {Classes.Ictest['it']} */
	it = async ( description, fn ) =>
	{
		const path = [ ...this.groupStack.map( ( { name } ) => name ), description ].join( ' › ' )
		const beforeEachHooks = [ this, ...this.groupStack ].flatMap( ( owner ) => owner.beforeEachHooks )
		const afterEachHooks = [ this, ...this.groupStack ].reverse().flatMap( ( owner ) => owner.afterEachHooks )
		const errors = await IctestInternal.runInOrder( [ ...beforeEachHooks, fn ] )

		loopThroughAfterEachHooks:
		for ( const hook of afterEachHooks ) { // all of them clean something up, so one broken does not stop the others
			errors.push( ...await IctestInternal.runInOrder( [ hook ] ) )
		}

		if ( errors.length ) {
			this.reportFailure( description, path, errors )
		} else {
			this.reportSuccess( description )
		}
	}

	/** @type {Classes.Ictest['beforeEach']} */
	beforeEach = ( fn ) =>
	{
		( this.groupStack.at( -1 ) ?? this ).beforeEachHooks.push( fn )
	}

	/** @type {Classes.Ictest['afterEach']} */
	afterEach = ( fn ) =>
	{
		( this.groupStack.at( -1 ) ?? this ).afterEachHooks.push( fn )
	}

	/** @type {Classes.Ictest['assert']} */
	assert = ( actual ) =>
	{
		this.asserted = actual
		return this
	}

	/** @type {Classes.Ictest['expect']} */
	expect = this.assert

	/** @type {Classes.Ictest['equal']} */
	equal = ( ...args ) => this.#equal( false, ...args )

	/** @type {Classes.Ictest['toBeDefined']} */
	toBeDefined = ( ...args ) => this.#toBeDefined( false, ...args )

	/** @type {Classes.Ictest['toBeInstanceOf']} */
	toBeInstanceOf = ( ...args ) => this.#toBeInstanceOf( false, ...args )

	/** @type {Classes.Ictest['hasReadOnlyProperty']} */
	hasReadOnlyProperty = ( ...args ) => this.#hasReadOnlyProperty( false, ...args )

	/** @type {Classes.Ictest['toThrow']} */
	toThrow = ( ...args ) => this.#toThrow( false, ...args )

	/** @type {Classes.Ictest['not']} */
	not = {

		equal: ( ...args ) => this.#equal( true, ...args ),

		toBeDefined: ( ...args ) => this.#toBeDefined( true, ...args ),

		toBeInstanceOf: ( ...args ) => this.#toBeInstanceOf( true, ...args ),

		hasReadOnlyProperty: ( ...args ) => this.#hasReadOnlyProperty( true, ...args ),

		toThrow: ( ...args ) =>
		{
			this.#toThrow( true, ...args )
		},

	}

	/** @type {Classes.Ictest['toBeNullOr']} */
	toBeNullOr = {

		equal: ( ...args ) => this.#checkUnlessNull( this.equal, args ),

		toBeDefined: ( ...args ) => this.#checkUnlessNull( this.toBeDefined, args ),

		toBeInstanceOf: ( ...args ) => this.#checkUnlessNull( this.toBeInstanceOf, args ),

		hasReadOnlyProperty: ( ...args ) => this.#checkUnlessNull( this.hasReadOnlyProperty, args ),

	}

	/**
	 * @template {Array<unknown>} Args
	 * @param {(...args: Args) => void} assertion
	 * @param {Args} args
	 * @returns {void}
	 */
	#checkUnlessNull ( assertion, args )
	{
		if ( this.asserted !== null ) {
			assertion( ...args )
		}
	}

	/** @returns {void} */
	#equal ( /** @type {boolean} */ isNegated, /** @type {unknown} */ expected, /** @type {string | undefined} */ possibleErrorText = undefined )
	{
		if ( ( this.asserted === expected ) !== isNegated ) {
			return
		}
		throw new Error( possibleErrorText ?? ( isNegated
			? `Expected value different from ${ IctestInternal.formatValue( expected ) }`
			: `Expected ${ IctestInternal.formatValue( expected ) }, but got ${ IctestInternal.formatValue( this.asserted ) }`
		) )
	}

	/** @returns {void} */
	#toBeDefined ( /** @type {boolean} */ isNegated, /** @type {string | undefined} */ possibleErrorText = undefined )
	{
		const isDefined = this.asserted !== undefined && this.asserted !== null
		if ( isDefined !== isNegated ) {
			return
		}
		throw new Error( possibleErrorText ?? ( isNegated
			? `Expected undefined or null, but got ${ IctestInternal.formatValue( this.asserted ) }`
			: `Expected defined value, but got ${ IctestInternal.formatValue( this.asserted ) }`
		) )
	}

	/** @returns {void} */
	#toBeInstanceOf ( /** @type {boolean} */ isNegated, /** @type {Function} */ type, /** @type {string | undefined} */ possibleErrorText = undefined )
	{
		if ( IctestInternal.isInstance( this.asserted, type ) !== isNegated ) {
			return
		}
		throw new Error( possibleErrorText ?? ( isNegated
			? `Expected value which is not instance of ${ type.name }, but got ${ IctestInternal.formatValue( this.asserted ) }`
			: `Expected instance of ${ type.name }, but got ${ IctestInternal.formatValue( this.asserted ) }`
		) )
	}

	/** @returns {void} */
	#hasReadOnlyProperty ( /** @type {boolean} */ isNegated, /** @type {PropertyKey} */ propertyName, /** @type {string | undefined} */ possibleErrorText = undefined )
	{
		const descriptor = IctestInternal.findPropertyDescriptor( this.asserted, propertyName )
		if ( !descriptor ) { // it is an error also for negated assertion, there is nothing to be read only or not
			throw new Error( possibleErrorText ?? `Property "${ String( propertyName ) }" is not in the object` )
		}
		const isReadOnly = 'writable' in descriptor ? !descriptor.writable : descriptor.set === undefined
		if ( isReadOnly !== isNegated ) {
			return
		}
		throw new Error( possibleErrorText ?? ( isNegated
			? `Property "${ String( propertyName ) }" is read only`
			: `Property "${ String( propertyName ) }" is not read only`
		) )
	}

	/** @returns {unknown} */
	#toThrow ( /** @type {boolean} */ isNegated, /** @type {Function | string | undefined} */ fn = undefined, /** @type {string | undefined} */ possibleErrorText = undefined )
	{
		const testedFunction = typeof fn === 'function' ? fn : this.asserted
		const errorText = typeof fn === 'string' ? fn : possibleErrorText
		if ( typeof testedFunction !== 'function' ) {
			throw new TypeError( `Expected function, but got ${ IctestInternal.formatValue( testedFunction ) }` )
		}
		const [ thrown ] = Ictest.#collectThrown( testedFunction )
		if ( Boolean( thrown ) !== isNegated ) {
			return thrown?.error
		}
		throw new Error( errorText ?? ( thrown
			? `Expected function not to throw an error, but it threw ${ IctestInternal.formatValue( IctestInternal.getErrorMessage( thrown.error ) ) }`
			: 'Expected function to throw an error'
		) )
	}

	/** @returns {Array<{ error: unknown }>} error is in an object, because also undefined can be thrown */
	static #collectThrown ( /** @type {Function} */ fn )
	{
		try {
			fn()
			return []
		} catch ( error ) {
			return [ { error } ]
		}
	}

}

const ict = new Ictest()

// for automatic runners of tests in a browser, because output of console can be changed by the tested code
Object.assign( globalThis, { ictestResults: ict.results } )

const {
	applySettings,
	clearSettings,
	group,
	groupClosed,
	it,
	beforeEach,
	afterEach,
	assert,
	expect,
	equal,
	toBeDefined,
	toBeInstanceOf,
	hasReadOnlyProperty,
	toThrow,
	not,
	toBeNullOr,
} = ict

export {
	Ictest,
	applySettings,
	clearSettings,
	group,
	groupClosed,
	it,
	beforeEach,
	afterEach,
	assert,
	expect,
	equal,
	toBeDefined,
	toBeInstanceOf,
	hasReadOnlyProperty,
	toThrow,
	not,
	toBeNullOr,
}
