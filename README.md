# ictest

- version: `1.0.0`
- important file: `ictest.mjs`
- integrity check: `sha256-83JLaVKz4kffXl70RN5KT5Mr8R7RBT9IS9tY+3UJY94=`

Small runtime for unit tests. The same file with tests runs in Node.js and also in a browser.

No configuration, no command line tool, no build step. Only pure JavaScript in one file, without dependencies.

## What's new?

### 1.0.0

First version as a separate npm package. Until now [StyleSwitch](https://github.com/iiic/StyleSwitch), [Dialogic](https://github.com/iiic/Dialogic), [consoleFilter.js](https://github.com/iiic/consoleFilter.js) and other projects had their own copies in `modules/ictest.mjs`, and these copies differed from each other. This version contains everything from all of them:

- `toThrow()`, `expect()`, `toBeNullOr`, exit code in Node.js and `ictestResults` in a browser are available everywhere.
- Bug fix: failed assertion with `not` does not reverse the meaning of the following assertions.
- Bug fix: error in `beforeEach()` or `afterEach()` is a failure of one test, it does not stop all the others.
- `toBeDefined()` refuses only `undefined` and `null`. Values `0`, `false` and empty string are defined.
- `toBeInstanceOf()` works also with primitive values, so `'text'` is an instance of `String`.
- Texts of errors contain both values, the expected one and the real one.

## Quick start

```bash
npm install --save-dev @iiic/ictest
```

Write some tests, for example into file `example.spec.mjs`:

```js
import { group, it, assert } from '@iiic/ictest'

await group( 'Numbers', async () =>
{

	await it( 'Sum of whole numbers', async () =>
	{
		assert( 1 + 2 ).equal( 3 )
	} )

	await it( 'Sum of decimal numbers', async () =>
	{
		assert( 0.1 + 0.2 ).equal( 0.3 )
	} )

} )
```

### Run tests in Node.js

```bash
node example.spec.mjs
```

The second test is wrong, so the result is:

```text
Numbers
  ✓ Sum of whole numbers
  ✗ Sum of decimal numbers
  Expected 0.3, but got 0.30000000000000004
```

Exit code is the number of failed tests ( 255 at most ), so `npm test` or GitHub Actions know that something is wrong. It is also possible to run it as `node --test example.spec.mjs`.

### Run tests in a browser

The same file, only the browser has to know where `@iiic/ictest` is:

```html
<script type="importmap">
	{
		"imports": {
			"@iiic/ictest": "./node_modules/@iiic/ictest/ictest.mjs?v=1.0.0"
		},
		"integrity": {
			"./node_modules/@iiic/ictest/ictest.mjs?v=1.0.0": "sha256-83JLaVKz4kffXl70RN5KT5Mr8R7RBT9IS9tY+3UJY94="
		}
	}
</script>
<script src="./example.spec.mjs" type="module"></script>
```

Results are written into the console of the browser ( F12 ). To see them directly in the page, use [console-filter-js](https://www.npmjs.com/package/console-filter-js), an example is in file `tests-runner.html` in the [repository](https://github.com/iiic/ictest).

## Assertions

| Assertion | It is fulfilled when |
| --- | --- |
| `assert( value ).equal( 5 )` | both values are the same, compared by `===` |
| `assert( value ).toBeDefined()` | the value is anything else than `undefined` and `null` |
| `assert( value ).toBeInstanceOf( Date )` | the value is an instance of the class |
| `assert( object ).hasReadOnlyProperty( 'name' )` | the object has the property, and it is not possible to change it |
| `assert( () => JSON.parse( '{' ) ).toThrow()` | the function throws an error, `toThrow()` returns this error |

- `not` reverses the meaning, for example `assert( value ).not.equal( 5 )`.
- `toBeNullOr` allows also `null`, for example `assert( value ).toBeNullOr.toBeInstanceOf( Date )`. It is not available for `toThrow()`.
- Every assertion accepts its own text of the error as the last parameter, for example `assert( value ).equal( 5, 'There should be five items' )`.
- `expect()` is the same function as `assert()`, use the name you like.

## Groups and hooks

```js
import { afterEach, assert, beforeEach, group, groupClosed, it } from '@iiic/ictest'

const items = new Set()

await group( 'Set', async () =>
{

	beforeEach( () => items.add( 'first' ) )
	afterEach( () => items.clear() )

	await it( 'Has one item', async () =>
	{
		assert( items.size ).equal( 1 )
	} )

	await groupClosed( 'Adding', async () =>
	{

		beforeEach( () => items.add( 'second' ) )

		await it( 'Has two items', async () =>
		{
			assert( items.size ).equal( 2 )
		} )

	} )

} )
```

- `groupClosed()` is collapsed in the console of the browser. When some of its tests fails, it opens itself, so the reason is always visible.
- `beforeEach()` and `afterEach()` are valid for the group where they are written and for all groups inside it. Outside of groups they are valid for all following tests.
- `beforeEach()` goes from the outer group to the inner one, `afterEach()` in the opposite direction, and it is called also after a failed test.

## Settings in the page

Scripts like StyleSwitch read their settings from an element `<script type="application/json" id="…">`. To test them with different settings, there are two functions:

- `applySettings( 'style-switch-settings', { autoRun: false } )` adds this element into the page, or replaces the existing one.
- `clearSettings( 'style-switch-settings' )` removes it.

There is no `document` in Node.js. If your tests need it, create it before them, for example by [jsdom](https://www.npmjs.com/package/jsdom).

## Results for other programs

In Node.js use the exit code. In a browser, all results are in `window.ictestResults`:

```js
{
	passed: 1,
	failed: 1,
	failures: [
		{ test: 'Numbers › Sum of decimal numbers', message: 'Expected 0.3, but got 0.30000000000000004' },
	],
}
```

For example in [Playwright](https://playwright.dev/), when a page with `example.spec.mjs` is opened:

```js
await page.evaluate( () => import( './example.spec.mjs' ) ) // does not run it again, only waits for the end of all tests
const results = await page.evaluate( () => window.ictestResults )
```

If you need separate groups, hooks and results, create your own instance:

```js
import { Ictest } from '@iiic/ictest'

const { group, it, assert, results } = new Ictest()
```

## Common gotchas

- Always write `await` before `group()`, `groupClosed()` and `it()`. Without it, tests run at the same time and they affect each other.
- `equal()` does not compare content of objects, so `assert( [ 1, 2 ] ).equal( [ 1, 2 ] )` fails. Compare texts instead: `assert( [ 1, 2 ].join() ).equal( '1,2' )`.
- `toThrow()` does not wait for asynchronous functions. Rejected promise can be tested this way: `assert( await promise.catch( ( error ) => error ) ).toBeInstanceOf( TypeError )`.
- The `.mjs` file must be served with a JavaScript MIME type. If imports fail in the browser, check your server configuration.

#### What are the other files for?

The npm package contains only `ictest.mjs`, this description, license, `package.json` and TypeScript annotations ( `ictest.d.mts`, `ictest.globals.d.ts` ). The script itself is pure JavaScript, annotations are used only by editors and by TypeScript.

Other files are only in the repository, they are **not needed** for running of your tests:

- `ictest.spec.mjs` unit tests of ictest, written in ictest.
- `tests-runner.html` HTML file used for run tests in Browser.
- `tsconfig.types.json` settings for the check of TypeScript annotations.
- folder `.github`, automatic checks for GitHub Actions ( workflow in `.github/workflows/checks.yml`, scripts in `.github/scripts` ).
- folder `.githooks`, optional local git hook which runs fast checks before every commit.
- `AGENTS.md` commands for AI agents, description how to work with this repository. Something like Readme for AI.

### Running tests

Unit tests of ictest itself are run via Node.js:

```bash
npm install
npm test
```

Tests can also be run in a browser by opening `tests-runner.html`, or automatically in headless Chromium:

```bash
npx playwright install chromium
npm run test:browser
```

Already installed Chrome or Edge can be used instead, path to it is in environment variable `CHROMIUM_PATH`.

TypeScript annotations, integrity hashes ( `sha256-…` ) written in HTML and Markdown files, and version numbers, can be checked with:

```bash
npm run check:types
npm run check:integrity
```

All of these checks run automatically on GitHub after every push and in every pull request ( `.github/workflows/checks.yml` ).
To run fast checks locally before every commit, enable the git hook once per clone:

```bash
git config core.hooksPath .githooks
```

### Services:

Unpkg: https://unpkg.com/@iiic/ictest

NPM: https://www.npmjs.com/package/@iiic/ictest

### Used technologies:

Console https://developer.mozilla.org/en-US/docs/Web/API/console

Import maps https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap

Subresource Integrity https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity
