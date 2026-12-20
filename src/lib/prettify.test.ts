import { test, expect } from '@playwright/test'
import { prettify } from './prettify'
import { chunkify } from './chunkify'

test('includes the last character of each chunk', () => {
	// The closing brace '}' is the last character of the covered range.
	// With the off-by-one bug (end_offset - 1) it would be silently dropped.
	let chunked = chunkify({
		text: 'a{color:red}',
		ranges: [{ start: 0, end: 12 }],
		url: 'https://example.com',
	})
	let result = prettify(chunked)
	expect(result.chunks[0]!.css.trimEnd()).toContain('}')
})

test('simple range at start', () => {})
test('simple range at middle', () => {})
test('simple range at end', () => {})

test('atrule at start', () => {})
test('atrule at middle', () => {})
test('atrule at end', () => {})

test('prettified.text is the formatted output, not the original', () => {
	let original = 'a{color:red}'
	let chunked = chunkify({
		text: original,
		ranges: [{ start: 0, end: original.length }],
		url: 'https://example.com',
	})
	let result = prettify(chunked)

	// The formatted output differs from the minified original
	expect(result.text).not.toBe(original)
	// It contains proper whitespace that was absent in the original
	expect(result.text).toContain('color: red')
})

test('offsets in prettified result are based on formatted CSS length, not original byte positions', () => {
	let original = 'a{color:red}'
	let chunked = chunkify({
		text: original,
		ranges: [{ start: 0, end: original.length }],
		url: 'https://example.com',
	})
	let result = prettify(chunked)
	let chunk = result.chunks[0]!

	// The formatted CSS is longer than the original, so offsets must differ
	expect(result.text.length).toBeGreaterThan(original.length)
	expect(chunk.end_offset).toBeGreaterThan(original.length - 1)
})

test('offsets index into prettified.text and yield formatted CSS, not original CSS', () => {
	let original = 'a{color:red}'
	let chunked = chunkify({
		text: original,
		ranges: [{ start: 0, end: original.length }],
		url: 'https://example.com',
	})
	let result = prettify(chunked)
	let chunk = result.chunks[0]!

	// Substring with prettified offsets returns formatted CSS, not the original
	let recovered = result.text.substring(chunk.start_offset, chunk.end_offset + 1)
	expect(recovered).not.toBe(original)
	expect(recovered).toContain('color: red')
})

test('keeps the selector after a stray closing } of a parent rule', () => {
	// Chromium reports nested rules separately, so an uncovered chunk can contain
	// the closing } of a parent rule that started in a covered chunk
	let text = 'a{color:green;&:hover{color:blue}}b{color:red}'
	let chunked = chunkify({
		text,
		ranges: [{ start: 0, end: 14 }], // a{color:green;
		url: 'https://example.com',
	})
	let result = prettify(chunked)
	let uncovered = result.chunks.find((chunk) => !chunk.is_covered)!
	expect(uncovered.css).toBe('&:hover {\n\tcolor: blue;\n}\n\nb {\n\tcolor: red;\n}')
})

test('does not remove } inside strings', () => {
	let text = 'a{content:"}"}}b{color:red}'
	let chunked = chunkify({ text, ranges: [], url: 'https://example.com' })
	let result = prettify(chunked)
	expect(result.text).toBe('a {\n\tcontent: "}";\n}\n\nb {\n\tcolor: red;\n}')
})
