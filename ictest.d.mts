/**
 * @file ictest.d.mts
 * @description Types for the module entry point ( import { it, assert } from '@iiic/ictest' ),
 * all declarations live in ictest.globals.d.ts
 * @version 1.0.0
 * @license CC-BY-SA-4.0
 */
/// <reference path="./ictest.globals.d.ts" />

/** Class of the runtime, own instance has its own groups, hooks and results */
export declare const Ictest: typeof Classes.Ictest
export type Ictest = Classes.Ictest

/** Adds settings ( as JSON in an element ) into the document, element with the same id is replaced */
export declare const applySettings: Classes.Ictest[ 'applySettings' ]

/** Removes settings added by `applySettings()` */
export declare const clearSettings: Classes.Ictest[ 'clearSettings' ]

/** Named group of tests */
export declare const group: Classes.Ictest[ 'group' ]

/** Named group of tests which is collapsed, it opens itself when some of its tests fails */
export declare const groupClosed: Classes.Ictest[ 'groupClosed' ]

/** One test, it fails when anything is thrown */
export declare const it: Classes.Ictest[ 'it' ]

/** Function called before every test in the current group ( or before all tests when it is outside of groups ) */
export declare const beforeEach: Classes.Ictest[ 'beforeEach' ]

/** Function called after every test in the current group ( or after all tests when it is outside of groups ) */
export declare const afterEach: Classes.Ictest[ 'afterEach' ]

/** Sets the value for assertions, for example `assert( 1 + 2 ).equal( 3 )` */
export declare const assert: Classes.Ictest[ 'assert' ]

/** The same as `assert()` */
export declare const expect: Classes.Ictest[ 'expect' ]

/** Is the value from the last `assert()` the same? Compared by `===` */
export declare const equal: Classes.Ictest[ 'equal' ]

/** Is the value from the last `assert()` anything else than `undefined` and `null`? */
export declare const toBeDefined: Classes.Ictest[ 'toBeDefined' ]

/** Is the value from the last `assert()` an instance of the class? */
export declare const toBeInstanceOf: Classes.Ictest[ 'toBeInstanceOf' ]

/** Has the object from the last `assert()` this property, and is it impossible to change it? */
export declare const hasReadOnlyProperty: Classes.Ictest[ 'hasReadOnlyProperty' ]

/** Does the function throw anything? Returns what was thrown */
export declare const toThrow: Classes.Ictest[ 'toThrow' ]

/** Assertions with the opposite meaning */
export declare const not: Classes.Ictest[ 'not' ]

/** Assertions which are fulfilled also by `null` */
export declare const toBeNullOr: Classes.Ictest[ 'toBeNullOr' ]
