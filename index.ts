export type Row = Readonly<Record<string, unknown>>
export type Issue = { row: number; field: string; message: string }
type Check = (value: unknown) => string | undefined
type Rules = {
  fields: Record<string, Check>
  unique: { field: string; normalize: (value: unknown) => string }
  firstRow?: number
}

export function preflight(rows: readonly Row[], rules: Rules) {
  const { fields, unique, firstRow = 2 } = rules
  if (!Number.isSafeInteger(firstRow) || firstRow < 1) throw new RangeError('Invalid firstRow')
  if (!Object.hasOwn(fields, unique.field)) throw new Error('Missing unique field rule')

  const issues: Issue[] = []
  const blocked = new Set<number>()
  const groups = new Map<string, number[]>()

  function report(row: number, field: string, message: string) {
    blocked.add(row)
    issues.push({ row, field, message })
  }

  const checks = Object.entries(fields)
  rows.forEach((record, index) => {
    const row = index + firstRow
    for (const [field, check] of checks) {
      const cell = Object.hasOwn(record, field) ? record[field] : undefined
      const error = check(cell)
      if (error !== undefined) {
        report(row, field, error)
      } else if (field === unique.field) {
        const key = unique.normalize(cell)
        const group = groups.get(key) ?? []
        group.push(row)
        groups.set(key, group)
      }
    }
  })

  // A duplicate disqualifies the first occurrence too, regardless of input order.
  for (const group of groups.values()) {
    if (group.length < 2) continue
    for (const row of group) {
      const other = row === group[0] ? group[1] : group[0]
      report(row, unique.field, `与第 ${other} 行重复`)
    }
  }

  const ready = rows.flatMap((_, i) => blocked.has(i + firstRow) ? [] : [i + firstRow])
  return {
    ready,
    invalidCount: blocked.size,
    issues: issues.sort((a, b) => a.row - b.row)
  }
}
