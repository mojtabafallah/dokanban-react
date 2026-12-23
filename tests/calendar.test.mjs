import test from 'node:test'
import assert from 'node:assert/strict'
import {jalali, month, move, wall, instant,iso} from '../src/calendar.ts'

test('leap Esfand and Nowruz align with Saturday-first columns',()=>{
 const end=Date.parse('2025-03-20')
 assert.equal(jalali(end),'۱۴۰۳/۱۲/۳۰')
 assert.equal(month(end).days.length,30)
 const next=month(move(end,1))
 assert.equal(next.title,'فروردین ۱۴۰۴')
 assert.equal(next.offset,6)
 assert.equal(iso(next.days[0]),'2025-03-21')
 assert.equal(jalali(move(end,12)),'۱۴۰۴/۱۲/۲۹')
})
test('Tehran midnight round trips across the UTC date boundary',()=>{
 const stamp='2026-12-22T20:30:00.000Z'
 const {date,time}=wall(Date.parse(stamp))
 assert.equal(jalali(date),'۱۴۰۵/۱۰/۰۲')
 assert.deepEqual(time,['00','00','00'])
 assert.equal(instant(date,time),stamp)
 assert.equal(instant(date,['14','35','00']),'2026-12-23T11:05:00.000Z')
})
