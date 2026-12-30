/**
 * @file ictest.globals.d.ts
 * @description TypeScript global declarations for ictest.
 * @version 1.0.0
 * @license CC-BY-SA-4.0
 */

declare global {

	namespace Types {

		/** Object with exit code, it is the global `process` in Node.js and a simple replacement in browsers */
		type IctestProcess = { exitCode?: number | string | null };

		/** One failed test */
		type IctestFailure = {

			/** Names of all groups around the test and name of the test itself, divided by " › " */
			test: string;

			/** What went wrong, errors are on separate lines when there are more of them ( for example also in a hook ) */
			message: string;
		};

		/** Results of all finished tests */
		type IctestResults = {
			passed: number;
			failed: number;
			failures: Array<IctestFailure>;
		};

		/** Content of a test, of a group, or a hook. It can be asynchronous, returned value is not used */
		type IctestCallback = () => unknown;

		/** Functions called before and after every test */
		type IctestHooks = {
			beforeEachHooks: Array<IctestCallback>;
			afterEachHooks: Array<IctestCallback>;
		};

		/** Group of tests which is just running */
		type IctestGroup = IctestHooks & { name: string; isCollapsed: boolean };

		/** Assertions about one value. All of them throw an error when the value is wrong, `possibleErrorText` replaces its text */
		type IctestAssertions = {

			/** Is it the same value? Compared by `===`, so two different objects with the same content are not equal */
			equal( expected: unknown, possibleErrorText?: string ): void;

			/** Is it anything else than `undefined` and `null`? */
			toBeDefined( possibleErrorText?: string ): void;

			/** Is it an instance of the class? Primitive values belong to their classes, so `'text'` is instance of `String` */
			toBeInstanceOf( type: Function, possibleErrorText?: string ): void;

			/** Has the object ( or its prototype ) this property, and is it impossible to change it? */
			hasReadOnlyProperty( propertyName: PropertyKey, possibleErrorText?: string ): void;
		};

		/** The same assertions with the opposite meaning */
		type IctestNegatedAssertions = IctestAssertions & {

			/** Does the function finish without an error? The function must not be asynchronous */
			toThrow( fn?: Function | string, possibleErrorText?: string ): void;
		};

	}

	namespace Classes {

		class IctestInternal {

			/** Where is the exit code written */
			process: Types.IctestProcess;

			/** Results of all finished tests */
			results: Types.IctestResults;

			/** Value from the last `assert()` */
			asserted: unknown;

			/** All currently opened groups, from the outer one to the inner one */
			groupStack: Array<Types.IctestGroup>;

			/** Hooks used for all tests, hooks of groups are in `groupStack` */
			beforeEachHooks: Array<Types.IctestCallback>;

			/** Hooks used for all tests, hooks of groups are in `groupStack` */
			afterEachHooks: Array<Types.IctestCallback>;

			/** Returns short description of the value for texts of errors */
			static formatValue( value: unknown ): string;

			/** Returns text of anything what can be thrown */
			static getErrorMessage( error: unknown ): string;

			/** Is the value ( also a primitive one ) an instance of the class? */
			static isInstance( value: unknown, type: Function ): boolean;

			/** Finds the property in the object or in its prototypes */
			static findPropertyDescriptor( value: unknown, propertyName: PropertyKey ): PropertyDescriptor | null;

			/** Calls functions one by one, returns the first error ( it stops the rest ) or an empty array */
			static runInOrder( callbacks: Array<Types.IctestCallback> ): Promise<Array<unknown>>;

			/** Opens the group in console, runs its content and closes it */
			createGroup( name: string, fn: Types.IctestCallback, isCollapsed: boolean ): Promise<void>;

			/** Opens collapsed groups again, so the reason of a failure is visible */
			openCollapsedGroups(): void;

			/** Writes down that the test passed */
			reportSuccess( description: string ): void;

			/** Writes down that the test failed */
			reportFailure( description: string, path: string, errors: Array<unknown> ): void;

		}

		/** Runs unit tests and writes their results into console */
		class Ictest extends IctestInternal implements Types.IctestAssertions {

			/** Adds settings ( as JSON in an element ) into the document, element with the same id is replaced */
			applySettings: ( elementId: string, settingsContent: unknown ) => void;

			/** Removes settings added by `applySettings()` */
			clearSettings: ( elementId: string ) => void;

			/** Named group of tests */
			group: ( name: string, fn: Types.IctestCallback ) => Promise<void>;

			/** Named group of tests which is collapsed, it opens itself when some of its tests fails */
			groupClosed: ( name: string, fn: Types.IctestCallback ) => Promise<void>;

			/** One test, it fails when anything is thrown */
			it: ( description: string, fn: Types.IctestCallback ) => Promise<void>;

			/** Function called before every test in the current group ( or before all tests when it is outside of groups ) */
			beforeEach: ( fn: Types.IctestCallback ) => void;

			/** Function called after every test in the current group ( or after all tests when it is outside of groups ) */
			afterEach: ( fn: Types.IctestCallback ) => void;

			/** Sets the value for assertions, for example `assert( 1 + 2 ).equal( 3 )` */
			assert: ( actual: unknown ) => Ictest;

			/** The same as `assert()` */
			expect: ( actual: unknown ) => Ictest;

			/** Is it the same value? Compared by `===`, so two different objects with the same content are not equal */
			equal: Types.IctestAssertions[ 'equal' ];

			/** Is it anything else than `undefined` and `null`? */
			toBeDefined: Types.IctestAssertions[ 'toBeDefined' ];

			/** Is it an instance of the class? Primitive values belong to their classes, so `'text'` is instance of `String` */
			toBeInstanceOf: Types.IctestAssertions[ 'toBeInstanceOf' ];

			/** Has the object ( or its prototype ) this property, and is it impossible to change it? */
			hasReadOnlyProperty: Types.IctestAssertions[ 'hasReadOnlyProperty' ];

			/** Does the function throw anything? Returns what was thrown. The function must not be asynchronous */
			toThrow: ( fn?: Function | string, possibleErrorText?: string ) => unknown;

			/** Assertions with the opposite meaning, for example `assert( 1 ).not.equal( 2 )` */
			not: Types.IctestNegatedAssertions;

			/** Assertions which are fulfilled also by `null`, for example `assert( null ).toBeNullOr.equal( 2 )` */
			toBeNullOr: Types.IctestAssertions;

		}

	}

	interface Window {

		/** Results of all finished tests, for automatic runners of tests in a browser */
		ictestResults?: Types.IctestResults;
	}

}

export { };
