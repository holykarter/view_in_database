let startTime = performance.now();
let startMemory = process.memoryUsage().heapUsed;



import { DatabaseSync } from 'node:sqlite';

// Initialize local SQLite database file
const db = new DatabaseSync('new_trading_tracker.db');

// 1. Create table with automatic UTC-5 date & timestamp defaults + computed P&L
db.exec(`
  CREATE TABLE IF NOT EXISTS weekly_trades (
    entry_date   TEXT PRIMARY KEY DEFAULT (date('now', 'localtime')),
    recorded_at  TEXT NOT NULL    DEFAULT (datetime('now', 'localtime')),
    usdtAmount  REAL NOT NULL,
    cad          REAL NOT NULL,
    pnl          REAL GENERATED ALWAYS AS (ROUND(usdtAmount - cad, 2)) STORED  
  );
`);


/**
 * Inserts or updates a weekly trade entry.
 * If entryDate is omitted/null, SQLite automatically uses the current UTC-5 date.
 * -5 vs -5 hours , why the hours
 */
function logEntry({ entryDate = null, usdtAmount, cad }) {
  if (entryDate) {
    const stmt = db.prepare(`
      INSERT INTO weekly_trades (entry_date, usdtAmount, cad)
      VALUES (?, ?, ?)
      ON CONFLICT(entry_date) DO UPDATE SET
        recorded_at = datetime('now', 'localtime'),
        usdtAmount = excluded.usdtAmount,
        cad         = excluded.cad

    `);
    stmt.run(entryDate, usdtAmount, cad);
  } else {
    // Omit entry_date so DEFAULT (date('now', '-5 hours')) triggers automatically
    const stmt = db.prepare(`
      INSERT INTO weekly_trades (usdtAmount, cad)
      VALUES (?, ?)
      ON CONFLICT(entry_date) DO UPDATE SET
        recorded_at = datetime('now', 'localtime'),
        usdtAmount = excluded.usdtAmount,
        cad         = excluded.cad
    `);
    stmt.run(usdtAmount, cad);
  }
}

// ============================================================================
// Example Usage with Your Data
// ============================================================================

let balance = [
    {entryDate: "2026-10-29" , usdtAmount:90, cad:146}, 
    {entryDate: "2026-11-16" , usdtAmount:75, cad:146},
    {entryDate: "2026-11-21" , usdtAmount:109, cad:160},
    {entryDate: "2026-11-27" , usdtAmount:109, cad:160}
]


// entry balance in database
balance.forEach((weeklyEntry) => {logEntry(weeklyEntry)})
// 1. Logging your spaecific entry ("Semaine 16 nov 2026", Sent: 101 CAD, Tradable: 85 USDT)

// here
// 2. Logging an entry WITHOUT specifying a date (auto-fills current UTC-5 date & hour)
//here

// 3. Query and display the full ledger
const rows = db.prepare(`
  SELECT 
    entry_date  AS "Date (PK)",
    recorded_at AS "Recorded At (UTC-5m",
    usdtAmount AS "USDT Amount",
    cad         AS "CAD",
    pnl         AS "P & L"
  FROM weekly_trades
  ORDER BY entry_date ASC
`).all();

console.table(rows);

let endTime = performance.now();
let endMemory = process.memoryUsage().heapUsed;
console.log("====================================")
console.log("time :" , endTime - startTime)
console.log("memory : ", endMemory - startMemory)
// ===================================================
// COMMAND TO EXPLORE LATER
// ====================================================
// node -e "const { DatabaseSync  } = require('node:sqlite'); const db = new DatabaseSync(':memory:'); console.log(db.prepare(\"SELECT datetime('now') AS utc, datetime('now', 'localtime') AS local\").get());"
