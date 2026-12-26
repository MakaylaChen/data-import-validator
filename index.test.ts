import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preflight } from './index.ts'

const rules = {
  fields: {
    code: (x: unknown) => typeof x === 'string' && x.trim() ? undefined : 'required',
    size: (x: unknown) => Number.isSafeInteger(x) ? undefined : 'integer'
  },
  unique: { field: 'code', normalize: (x: unknown) => String(x).trim().toUpperCase() }
}

test('flag every copy, including the first and rows with unrelated issues', () => {
  const rows = [
    { code: 'x', size: 1 }, { code: ' X ', size: '2' },
    { code: 'X', size: 3 }, { code: 'Y', size: 0 }
  ]
  const result = preflight(rows, rules)
  assert.deepEqual(result.ready, [5])
  assert.equal(result.invalidCount, 3)
  assert.deepEqual(result.issues.map(i => i.row), [2, 3, 3, 4])
  assert.equal(result.issues[0]?.message, '与第 3 行重复')
  assert.equal(result.issues[3]?.message, '与第 2 行重复')
})

test('missing keys do not form a duplicate group; show all column errors', () => {
  const result = preflight([{}, { code: ' ', size: 0 }], rules)
  assert.deepEqual(result.issues, [
    { row: 2, field: 'code', message: 'required' },
    { row: 2, field: 'size', message: 'integer' },
    { row: 3, field: 'code', message: 'required' }
  ])
})

test('custom offsets, unchanged input and no raw values in the report', () => {
  const row = Object.freeze({ code: ' private-note ', size: 2 })
  const result = preflight([row, row], { ...rules, firstRow: 7 })
  assert.deepEqual(result.issues.map(i => i.row), [7, 8])
  assert.doesNotMatch(JSON.stringify(result), /private-note/)
})

test('special property names work as values, inherited cells are ignored', () => {
  const inherited = Object.assign(Object.create({ code: 'A' }), { size: 1 })
  const result = preflight([{ code: '__proto__', size: 1 }, inherited], rules)
  assert.deepEqual(result.ready, [2])
  assert.equal(result.issues[0]?.field, 'code')
})

test('empty input and invalid configuration', () => {
  assert.deepEqual(preflight([], rules), { ready: [], invalidCount: 0, issues: [] })
  assert.throws(() => preflight([], { ...rules, firstRow: -1 }), RangeError)
  assert.throws(() => preflight([], { ...rules, fields: {} }), /Missing unique field/)
})
