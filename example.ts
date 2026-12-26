import { preflight } from './index.ts'

const inventory = [
  { code: 'M-01', quantity: 3 },
  { code: ' m-01 ', quantity: -1 },
  { code: '', quantity: 2.5 },
  { code: 'T-04', quantity: 0 }
]

const result = preflight(inventory, {
  fields: {
    code: value => typeof value === 'string' && value.trim() ? undefined : '缺少编号',
    quantity: value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
      ? undefined : '数量必须是非负整数'
  },
  unique: { field: 'code', normalize: value => String(value).trim().toUpperCase() }
})

console.table(result.issues)
console.log('有问题的行数：', result.invalidCount)
console.log('通过的行号：', result.ready)
