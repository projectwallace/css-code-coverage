import { type ChunkedCoverage } from './chunkify'
import { format } from '@projectwallace/format-css'
import { tokenize } from '@projectwallace/css-parser/tokenizer'
import { TOKEN_LEFT_BRACE, TOKEN_RIGHT_BRACE } from '@projectwallace/css-parser/token-types'

export type PrettifiedChunk = ChunkedCoverage['chunks'][number] & {
	start_line: number
	end_line: number
	total_lines: number
	css: string
}

export type PrettifiedCoverage = Omit<ChunkedCoverage, 'chunks'> & {
	chunks: PrettifiedChunk[]
}

// A chunk can contain the closing } of a parent rule that started in an earlier chunk,
// e.g. `&:hover{color:red}}.next{}` when nested rules are reported separately.
// Formatting that as-is drops the selector after the stray }, so remove unbalanced }'s first.
function remove_stray_closing_braces(css: string): string {
	if (css.indexOf('}') === -1) return css

	let depth = 0
	let result = ''
	let last_end = 0
	tokenize(css, (token_type, start, end) => {
		if (token_type === TOKEN_LEFT_BRACE) {
			depth++
		} else if (token_type === TOKEN_RIGHT_BRACE) {
			if (depth === 0) {
				result += css.slice(last_end, start)
				last_end = end
			} else {
				depth--
			}
		}
	})
	return result + css.slice(last_end)
}

export function prettify(stylesheet: ChunkedCoverage): PrettifiedCoverage {
	let { chunks } = stylesheet
	let last_index = chunks.length - 1
	let line = 1
	let offset = 0

	let pretty_chunks = chunks.map((chunk, index) => {
		let css = format(
			remove_stray_closing_braces(stylesheet.text.substring(chunk.start_offset, chunk.end_offset)),
		).trim()

		if (chunk.is_covered) {
			// mark the newline after the previous uncovered block as covered
			if (index > 0) {
				css = '\n' + css
			}
			// mark the line between this chunk and the next one as covered
			if (index < last_index) {
				css += '\n'
			}
		}

		let total_lines = 1
		for (let i = css.indexOf('\n'); i !== -1; i = css.indexOf('\n', i + 1)) {
			total_lines++
		}

		let start_offset = offset
		let start_line = line
		offset += css.length - 1
		line += total_lines

		return {
			is_covered: chunk.is_covered,
			start_offset,
			end_offset: offset,
			start_line,
			end_line: line - 1,
			total_lines,
			css,
		}
	})

	return {
		url: stylesheet.url,
		text: pretty_chunks.map(({ css }) => css).join('\n'),
		chunks: pretty_chunks,
	}
}
