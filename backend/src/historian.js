/**
 * historian.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Time-series data historian backed by SQLite (better-sqlite3).
 *
 * Schema:
 *   TABLE samples (
 *     ts       INTEGER NOT NULL,   — Unix epoch milliseconds
 *     tag_id   TEXT    NOT NULL,
 *     value    REAL    NOT NULL
 *   )
 *   INDEX on (tag_id, ts)
 *
 * Data retention: last 24 hours (purge runs every 10 minutes).
 * Logging interval: every 5 seconds (configurable via LOG_INTERVAL_SEC).
 */

const { DatabaseSync } = require('node:sqlite');
const path     = require('path');
const fs       = require('fs');

const DB_DIR  = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'historian.db');
const LOG_INTERVAL_SEC = 5;        // Log every N seconds
const RETENTION_MS     = 24 * 60 * 60 * 1000; // 24 hours

class Historian {
  constructor() {
    // Ensure data directory exists
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

    this.db = new DatabaseSync(DB_PATH);
    this._init();
    this._counter  = 0;
    this._interval = null;
    this._pendingTags = null;
  }

  // ── Initialise schema ──────────────────────────────────────────────────────

  _init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS samples (
        ts      INTEGER NOT NULL,
        tag_id  TEXT    NOT NULL,
        value   REAL    NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_samples_tag_ts ON samples (tag_id, ts);
    `);
    // WAL mode for better performance
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA synchronous = NORMAL');
    console.log(`[Historian] DB ready at ${DB_PATH}`);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Called on every simulator tick.  Logs a snapshot every LOG_INTERVAL_SEC seconds.
   * @param {object} liveTags  — the shared live tag map
   */
  record(liveTags) {
    this._counter++;
    if (this._counter % LOG_INTERVAL_SEC !== 0) return;

    const now  = Date.now();
    const insert = this.db.prepare('INSERT INTO samples (ts, tag_id, value) VALUES (?, ?, ?)');
    this.db.exec('BEGIN');
    try {
      for (const tag of Object.values(liveTags)) {
        if (typeof tag.value === 'number' && isFinite(tag.value)) {
          insert.run(now, tag.id, tag.value);
        }
      }
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }

    // Purge old data every 120 log-intervals (~10 minutes)
    if (this._counter % (LOG_INTERVAL_SEC * 120) === 0) {
      this._purge();
    }
  }

  /**
   * Query historical data for one or more tags over a time window.
   *
   * @param {string[]} tagIds
   * @param {number}   startTs  — Unix epoch ms
   * @param {number}   endTs    — Unix epoch ms
   * @param {number}   maxPoints — downsample target (default 500 per tag)
   * @returns {object[]} Array of { ts, [tagId]: value, ... } records
   */
  query(tagIds, startTs, endTs, maxPoints = 500) {
    if (!tagIds || tagIds.length === 0) return [];

    // For each tag, fetch raw rows then downsample (LTTB-lite: bucket average)
    const allRows = {};
    const stmt = this.db.prepare(
      'SELECT ts, value FROM samples WHERE tag_id = ? AND ts BETWEEN ? AND ? ORDER BY ts ASC'
    );

    for (const id of tagIds) {
      const rows = stmt.all(id, startTs, endTs);
      allRows[id] = rows.length > maxPoints ? this._downsample(rows, maxPoints) : rows;
    }

    // Merge into wide-format records keyed by timestamp
    const merged = new Map();
    for (const [tagId, rows] of Object.entries(allRows)) {
      for (const { ts, value } of rows) {
        if (!merged.has(ts)) merged.set(ts, { ts });
        merged.get(ts)[tagId] = value;
      }
    }

    return Array.from(merged.values()).sort((a, b) => a.ts - b.ts);
  }

  /**
   * Return the latest recorded value for a tag.
   */
  latest(tagId) {
    const rows = this.db.prepare(
      'SELECT ts, value FROM samples WHERE tag_id = ? ORDER BY ts DESC LIMIT 1'
    ).all(tagId);
    return rows[0] || null;
  }

  close() {
    this.db.close();
  }

  // ── Internal helpers ───────────────────────────────────────────────────────

  _purge() {
    const cutoff = Date.now() - RETENTION_MS;
    this.db.prepare('DELETE FROM samples WHERE ts < ?').run(cutoff);
    console.log(`[Historian] Purge ran (cutoff: ${new Date(cutoff).toISOString()})`);
  }

  /** Bucket-average downsampling to stay within maxPoints */
  _downsample(rows, maxPoints) {
    if (rows.length <= maxPoints) return rows;
    const bucketSize = Math.ceil(rows.length / maxPoints);
    const result = [];
    for (let i = 0; i < rows.length; i += bucketSize) {
      const bucket = rows.slice(i, i + bucketSize);
      const avgTs  = Math.round(bucket.reduce((s, r) => s + r.ts, 0) / bucket.length);
      const avgVal = bucket.reduce((s, r) => s + r.value, 0) / bucket.length;
      result.push({ ts: avgTs, value: parseFloat(avgVal.toFixed(4)) });
    }
    return result;
  }
}

module.exports = Historian;
