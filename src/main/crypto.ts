/**
 * crypto.ts — AES-256-GCM encryption engine for TaskFlow V2.5.0
 *
 * Two layers:
 *  1. Database-at-rest: encrypt/decrypt the SQLite file on shutdown/startup
 *  2. Attachment encryption: per-file AES-256-GCM with unique IV + auth tag
 *
 * Master key: 64-char hex (32 bytes) generated once, stored in userData/.taskflow.key
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 16        // 128-bit IV
const TAG_LENGTH = 16       // 128-bit auth tag
const KEY_LENGTH = 32       // 256-bit key
const MAGIC_HEADER = Buffer.from('TFENCv1', 'ascii') // 7-byte magic to identify encrypted files

// ─── Master Key Management ────────────────────────────────────────────────────

/** Derive or load the master encryption key (64-char hex = 32 bytes). */
export function getOrCreateMasterKey(userDataPath: string): string {
  const keyPath = join(userDataPath, '.taskflow.key')

  if (existsSync(keyPath)) {
    const stored = readFileSync(keyPath, 'utf-8').trim()
    if (stored.length === 64) return stored
  }

  // Generate cryptographically strong key
  const keyBytes = randomBytes(KEY_LENGTH)
  const hexKey = keyBytes.toString('hex')

  // Write with restrictive permissions (owner-only on Unix; Windows ACLs handle it)
  writeFileSync(keyPath, hexKey, { mode: 0o600 })

  return hexKey
}

/** Convert hex key string to Buffer. */
function keyToBuffer(hexKey: string): Buffer {
  return Buffer.from(hexKey, 'hex')
}

// ─── Database File Encryption (At-Rest) ───────────────────────────────────────

/**
 * Encrypt a file buffer with AES-256-GCM.
 * Output format: [7-byte magic][16-byte IV][16-byte auth tag][encrypted data]
 */
export function encryptBuffer(plainBuffer: Buffer, hexKey: string): Buffer {
  const key = keyToBuffer(hexKey)
  const iv = randomBytes(IV_LENGTH)

  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()])
  const authTag = cipher.getAuthTag()

  // Prepend magic + IV + auth tag
  return Buffer.concat([MAGIC_HEADER, iv, authTag, encrypted])
}

/**
 * Decrypt a file buffer that was encrypted with encryptBuffer.
 * Validates magic header, extracts IV + auth tag, then decrypts.
 */
export function decryptBuffer(encBuffer: Buffer, hexKey: string): Buffer {
  if (encBuffer.length < MAGIC_HEADER.length + IV_LENGTH + TAG_LENGTH + 1) {
    throw new Error('Encrypted buffer too small')
  }

  // Verify magic header
  const header = encBuffer.subarray(0, MAGIC_HEADER.length)
  if (!header.equals(MAGIC_HEADER)) {
    throw new Error('Invalid encryption header — file is not encrypted or corrupt')
  }

  const iv = encBuffer.subarray(MAGIC_HEADER.length, MAGIC_HEADER.length + IV_LENGTH)
  const authTag = encBuffer.subarray(MAGIC_HEADER.length + IV_LENGTH, MAGIC_HEADER.length + IV_LENGTH + TAG_LENGTH)
  const encrypted = encBuffer.subarray(MAGIC_HEADER.length + IV_LENGTH + TAG_LENGTH)

  const key = keyToBuffer(hexKey)
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  return Buffer.concat([decipher.update(encrypted), decipher.final()])
}

/**
 * Check if a file buffer starts with our encryption magic header.
 */
export function isEncrypted(buffer: Buffer): boolean {
  if (buffer.length < MAGIC_HEADER.length) return false
  return buffer.subarray(0, MAGIC_HEADER.length).equals(MAGIC_HEADER)
}

// ─── Database-Level Encryption ────────────────────────────────────────────────

/**
 * Encrypt the SQLite database file for at-rest storage.
 * Called on app shutdown.
 */
export function encryptDatabaseFile(dbPath: string, hexKey: string): void {
  if (!existsSync(dbPath)) return
  const raw = readFileSync(dbPath)
  if (isEncrypted(raw)) return // already encrypted

  const encrypted = encryptBuffer(raw, hexKey)
  writeFileSync(dbPath, encrypted)
}

/**
 * Decrypt the SQLite database file for runtime access.
 * Called on app startup, before opening with better-sqlite3.
 * Decrypts in-place, returns path to the now-decrypted file.
 */
export function decryptDatabaseFile(dbPath: string, hexKey: string): void {
  if (!existsSync(dbPath)) return
  const raw = readFileSync(dbPath)
  if (!isEncrypted(raw)) return // not encrypted yet (first run)

  const decrypted = decryptBuffer(raw, hexKey)
  writeFileSync(dbPath, decrypted)
}

// ─── Attachment-Level Encryption ──────────────────────────────────────────────

export interface EncryptedAttachment {
  /** The encrypted file buffer written to disk */
  encryptedData: Buffer
  /** IV used for this encryption (16 bytes, stored in DB) */
  iv: string
  /** Auth tag (16 bytes, stored in DB) */
  authTag: string
}

/**
 * Encrypt a file buffer for attachment storage.
 * Returns the encrypted data + IV + auth tag for DB storage.
 */
export function encryptAttachment(plainBuffer: Buffer, hexKey: string): EncryptedAttachment {
  const key = keyToBuffer(hexKey)
  const iv = randomBytes(IV_LENGTH)

  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()])
  const authTag = cipher.getAuthTag()

  return {
    encryptedData: encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  }
}

/**
 * Decrypt an attachment file buffer for viewing.
 * Reads the encrypted file from disk, decrypts with stored IV + auth tag.
 */
export function decryptAttachment(encryptedBuffer: Buffer, ivHex: string, tagHex: string, hexKey: string): Buffer {
  const key = keyToBuffer(hexKey)
  const iv = Buffer.from(ivHex, 'hex')
  const authTag = Buffer.from(tagHex, 'hex')

  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  return Buffer.concat([decipher.update(encryptedBuffer), decipher.final()])
}
