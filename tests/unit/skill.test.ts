// Spec 016: the skill for AI assistants
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { createSkillSaver, skillArchive, skillArchiveName } from '../../src/main/skill'
import { zip } from '../../src/main/skill/zip'
import { SKILL_RAW_URL } from '../../src/shared/project'
import { skillInstallCommand } from '../../src/shared/skill'
import { createTools } from '../../src/main/mcp/tools'
import { STAGES } from '../../src/domain/stages'
import { memoryRepository } from './helpers/db'

const skill = readFileSync(join(__dirname, '../../skills/findy/SKILL.md'), 'utf8')

/** The `### name` headings between `## Tools` and the next `## ` heading */
function skillTools(text: string): string[] {
  const section = text.split(/^## /m).find((part) => part.startsWith('Tools\n')) ?? ''
  return [...section.matchAll(/^### (\S+)$/gm)].map((match) => match[1]!)
}

describe('skill (spec 016)', () => {
  it('describes exactly the MCP tools of this version (NFR-003, FR-002)', () => {
    const tools = createTools(memoryRepository().repository).map((tool) => tool.name)
    expect(skillTools(skill).sort()).toEqual(tools.sort())
  })

  it('names every stage id (FR-003)', () => {
    for (const stage of STAGES) expect(skill).toContain(`\`${stage}\``)
  })

  it('has the Agent Skills front matter: name findy and a description (FR-001)', () => {
    const front = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? ''
    expect(front).toMatch(/^name: findy$/m)
    expect(front).toMatch(/^description: .{50,1024}$/m)
  })

  it('stays short enough to load whole (NFR-004)', () => {
    expect(skill.split('\n').length).toBeLessThanOrEqual(500)
  })
})

/** The entries of a zip from its central directory (a reader for the test only) */
function readZip(bytes: Uint8Array): { path: string; data: string; method: number }[] {
  const buffer = Buffer.from(bytes)
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const count = buffer.readUInt16LE(end + 10)
  let at = buffer.readUInt32LE(end + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    expect(buffer.readUInt32LE(at)).toBe(0x02014b50)
    const method = buffer.readUInt16LE(at + 10)
    const size = buffer.readUInt32LE(at + 20)
    const nameLength = buffer.readUInt16LE(at + 28)
    const offset = buffer.readUInt32LE(at + 42)
    const path = buffer.toString('utf8', at + 46, at + 46 + nameLength)
    expect(buffer.readUInt32LE(offset)).toBe(0x04034b50)
    const start = offset + 30 + buffer.readUInt16LE(offset + 26)
    const raw = buffer.subarray(start, start + size)
    entries.push({
      path,
      method,
      data: (method === 8 ? inflateRawSync(raw) : raw).toString('utf8'),
    })
    at += 46 + nameLength
  }
  return entries
}

describe('skill archive (FR-010, FR-012)', () => {
  it('has the findy folder at the root with SKILL.md, stored, with the right CRC', () => {
    const entries = readZip(skillArchive(skill))
    expect(entries.map((entry) => entry.path)).toEqual(['findy/', 'findy/SKILL.md'])
    expect(entries[1]!.data).toBe(skill)
    expect(entries.every((entry) => entry.method === 0)).toBe(true)
  })

  it('keeps UTF-8 names and text; the same input gives the same bytes', () => {
    const files = [{ path: 'тека/файл.md', data: new TextEncoder().encode('Привіт — ʼ') }]
    expect(readZip(zip(files))).toEqual([{ path: 'тека/файл.md', data: 'Привіт — ʼ', method: 0 }])
    expect(zip(files)).toEqual(zip(files))
  })

  it('an empty archive is valid', () => {
    expect(readZip(zip([]))).toEqual([])
  })

  it('the CRC matches the data', () => {
    const bytes = Buffer.from(zip([{ path: 'a.txt', data: new TextEncoder().encode('abc') }]))
    // CRC-32 of "abc"
    expect(bytes.readUInt32LE(14)).toBe(0x352441c2)
  })
})

describe('zip headers (FR-012, PKWARE APPNOTE 4.3.7–4.3.16)', () => {
  const VERSION = 20
  const UTF8_NAMES = 0x0800
  const DOS_DATE = (1 << 5) | 1 // 1 January 1980
  const text = new TextEncoder().encode('abc')
  const bytes = Buffer.from(
    zip([
      { path: 'тека/', data: new Uint8Array() },
      { path: 'тека/a.txt', data: text },
    ]),
  )
  const folderName = Buffer.byteLength('тека/')
  const fileName = Buffer.byteLength('тека/a.txt')
  const fileAt = 30 + folderName
  const directoryAt = fileAt + 30 + fileName + text.length
  const endAt = bytes.length - 22

  /** The fields of a local header at `at` */
  const local = (at: number) => ({
    signature: bytes.readUInt32LE(at),
    version: bytes.readUInt16LE(at + 4),
    flags: bytes.readUInt16LE(at + 6),
    method: bytes.readUInt16LE(at + 8),
    time: bytes.readUInt16LE(at + 10),
    date: bytes.readUInt16LE(at + 12),
    crc: bytes.readUInt32LE(at + 14),
    compressed: bytes.readUInt32LE(at + 18),
    size: bytes.readUInt32LE(at + 22),
    nameLength: bytes.readUInt16LE(at + 26),
    extraLength: bytes.readUInt16LE(at + 28),
  })

  /** The fields of a central directory header at `at` */
  const central = (at: number) => ({
    signature: bytes.readUInt32LE(at),
    madeBy: bytes.readUInt16LE(at + 4),
    version: bytes.readUInt16LE(at + 6),
    flags: bytes.readUInt16LE(at + 8),
    method: bytes.readUInt16LE(at + 10),
    time: bytes.readUInt16LE(at + 12),
    date: bytes.readUInt16LE(at + 14),
    crc: bytes.readUInt32LE(at + 16),
    compressed: bytes.readUInt32LE(at + 20),
    size: bytes.readUInt32LE(at + 24),
    nameLength: bytes.readUInt16LE(at + 28),
    rest: bytes.subarray(at + 30, at + 38).toString('hex'),
    attributes: bytes.readUInt32LE(at + 38),
    offset: bytes.readUInt32LE(at + 42),
  })

  const common = { version: VERSION, flags: UTF8_NAMES, method: 0, time: 0, date: DOS_DATE }

  it('writes the local headers: stored, UTF-8 names, a fixed date, sizes and CRC', () => {
    expect(local(0)).toEqual({
      signature: 0x04034b50,
      ...common,
      crc: 0,
      compressed: 0,
      size: 0,
      nameLength: folderName,
      extraLength: 0,
    })
    expect(bytes.toString('utf8', 30, fileAt)).toBe('тека/')
    expect(local(fileAt)).toEqual({
      signature: 0x04034b50,
      ...common,
      crc: 0x352441c2, // CRC-32 of "abc"
      compressed: 3,
      size: 3,
      nameLength: fileName,
      extraLength: 0,
    })
    expect(bytes.toString('utf8', fileAt + 30, directoryAt)).toBe('тека/a.txtabc')
  })

  it('writes the central directory: the folder attribute only on a folder, the offsets', () => {
    expect(central(directoryAt)).toEqual({
      signature: 0x02014b50,
      madeBy: VERSION,
      ...common,
      crc: 0,
      compressed: 0,
      size: 0,
      nameLength: folderName,
      rest: '0'.repeat(16),
      attributes: 0x10,
      offset: 0,
    })
    const fileEntryAt = directoryAt + 46 + folderName
    expect(central(fileEntryAt)).toEqual({
      signature: 0x02014b50,
      madeBy: VERSION,
      ...common,
      crc: 0x352441c2,
      compressed: 3,
      size: 3,
      nameLength: fileName,
      rest: '0'.repeat(16),
      attributes: 0,
      offset: fileAt,
    })
    expect(fileEntryAt + 46 + fileName).toBe(endAt)
  })

  it('writes the end record: the entry counts, the directory size and offset', () => {
    expect(bytes.readUInt32LE(endAt)).toBe(0x06054b50)
    expect(bytes.readUInt16LE(endAt + 4)).toBe(0) // this disk
    expect(bytes.readUInt16LE(endAt + 6)).toBe(0) // disk of the directory
    expect(bytes.readUInt16LE(endAt + 8)).toBe(2)
    expect(bytes.readUInt16LE(endAt + 10)).toBe(2)
    expect(bytes.readUInt32LE(endAt + 12)).toBe(endAt - directoryAt)
    expect(bytes.readUInt32LE(endAt + 16)).toBe(directoryAt)
    expect(bytes.readUInt16LE(endAt + 20)).toBe(0) // comment length
  })

  it('a file whose name starts with a slash is not a folder', () => {
    const archive = Buffer.from(zip([{ path: '/a.txt', data: text }]))
    const at = 30 + '/a.txt'.length + text.length
    expect(archive.readUInt32LE(at + 38)).toBe(0)
  })
})

describe('skill saver (FR-021)', () => {
  const deps = (path: string | null) => ({
    version: '0.6.0',
    skillText: skill,
    pickSavePath: vi.fn(async () => path),
    writeBytes: vi.fn(async () => {}),
  })

  it('proposes the versioned name and writes the archive', async () => {
    const d = deps('/tmp/x.zip')
    expect(await createSkillSaver(d).save()).toEqual({ status: 'saved' })
    expect(d.pickSavePath).toHaveBeenCalledWith('findy-skill-0.6.0.zip')
    expect(skillArchiveName('1.2.3')).toBe('findy-skill-1.2.3.zip')
    expect(d.writeBytes).toHaveBeenCalledWith('/tmp/x.zip', skillArchive(skill))
  })

  it('a cancel writes nothing', async () => {
    const d = deps(null)
    expect(await createSkillSaver(d).save()).toEqual({ status: 'cancelled' })
    expect(d.writeBytes).not.toHaveBeenCalled()
  })
})

describe('install command (spec 017)', () => {
  it('the README in both languages shows both commands as the app builds them (FR-007)', () => {
    for (const name of ['README.md', 'README.uk.md']) {
      const readme = readFileSync(join(__dirname, '../..', name), 'utf8')
      expect(readme, name).toContain(skillInstallCommand('posix'))
      expect(readme, name).toContain(skillInstallCommand('powershell'))
    }
  })

  it('posix: one line, the main branch file, a temp file moved only after a good download', () => {
    const command = skillInstallCommand('posix')
    expect(command).not.toContain('\n')
    expect(command).toContain(`"${SKILL_RAW_URL}"`)
    expect(SKILL_RAW_URL).toMatch(
      /^https:\/\/raw\.githubusercontent\.com\/.+\/main\/skills\/findy\/SKILL\.md$/,
    )
    expect(command).toBe(
      'mkdir -p ~/.claude/skills/findy && curl -fsSL "' +
        SKILL_RAW_URL +
        '" -o ~/.claude/skills/findy/SKILL.md.tmp && ' +
        'mv ~/.claude/skills/findy/SKILL.md.tmp ~/.claude/skills/findy/SKILL.md',
    )
  })

  it('PowerShell: one line, quoted paths (spaces in the home folder), move only on success', () => {
    const command = skillInstallCommand('powershell', 'https://example.com/SKILL.md')
    expect(command).not.toContain('\n')
    expect(command).toBe(
      '$d = "$HOME\\.claude\\skills\\findy"; ' +
        'New-Item -ItemType Directory -Force $d | Out-Null; ' +
        'Invoke-WebRequest -UseBasicParsing "https://example.com/SKILL.md" -OutFile "$d\\SKILL.md.tmp"; ' +
        'if ($?) { Move-Item -Force "$d\\SKILL.md.tmp" "$d\\SKILL.md" }',
    )
  })
})
