import type { Coverage } from './parse-coverage'

const AT_SIGN = 64
const LONGEST_ATRULE_NAME = '@-webkit-font-feature-values'.length
const BACKSLASH = 92
const WHITESPACE_REGEX = /\s/

// An `@` is escaped (and thus part of an identifier) when preceded by an odd number of backslashes
function is_escaped(text: string, offset: number): boolean {
	let backslashes = 0
	while (text.charCodeAt(offset - 1 - backslashes) === BACKSLASH) {
		backslashes++
	}
	return backslashes % 2 === 1
}

// Returns the char at the first non-whitespace position from `offset`, and that position
function next_non_whitespace(text: string, offset: number): [string, number] {
	let char = text.charAt(offset)
	while (WHITESPACE_REGEX.test(char)) {
		char = text.charAt(++offset)
	}
	return [char, offset]
}

// Mutates the ranges of `coverage` in place
export function extend_ranges(coverage: Coverage): Coverage {
	let { ranges, text } = coverage

	for (let index = 0; index < ranges.length; index++) {
		let range = ranges[index]!
		let prev_range = ranges[index - 1]

		// Adjust ranges to include @-rule name (only preludes included)
		// Heuristic: atrule names are no longer than LONGEST_ATRULE_NAME
		for (let i = range.start; i >= range.start - LONGEST_ATRULE_NAME; i--) {
			// Make sure to not overlap with the previous range
			if (prev_range && prev_range.end > i) {
				break
			}

			if (text.charCodeAt(i) === AT_SIGN && !is_escaped(text, i)) {
				range.start = i
				// Look if the next character might be the opening { of the atrule's block
				if (next_non_whitespace(text, range.end)[0] === '{') {
					range.end++
				}
				break
			}
		}

		// If the next non-whitespace characters are }, add them to the current range.
		// There can be several: when a nested rule is covered, Chromium reports a range ending at the
		// nested rule's own }, leaving the closing } of its parent rule(s) and/or atrule(s) uncovered.
		let [char, offset] = next_non_whitespace(text, range.end)
		while (char === '}') {
			range.end = offset + 1
			;[char, offset] = next_non_whitespace(text, range.end)
		}
	}

	return coverage
}
