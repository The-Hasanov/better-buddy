#!/usr/bin/env node
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

import { designBuddy, SPECIES_NAMES } from './templates/index.mjs'
import { describeAssembly, describePart } from './templates/partdown.mjs'

const run = promisify(execFile)
const HOME = join(homedir(), '.claude/better-buddy')
const TOOL = join(HOME, 'tool')
const STYLE = JSON.parse(readFileSync(new URL('style.json', import.meta.url), 'utf8'))

const fail = message => {
  console.error(`better-buddy: ${message}`)
  process.exit(1)
}

const findTool = () => {
  if (!existsSync(join(TOOL, 'cli.sha256'))) fail('the 3D Builds tool is not on this computer yet. Get it first')

  const [expected, file] = readFileSync(join(TOOL, 'cli.sha256'), 'utf8').trim().split(/\s+/)
  const cli = join(TOOL, file)
  const actual = createHash('sha256').update(readFileSync(cli)).digest('hex')
  if (actual !== expected) fail('the checksum of the 3D Builds tool is wrong. Do not run it')

  return cli
}

const exportAll = async (cli, project, out, names) => {
  const waiting = [...names]
  const work = async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) await run(process.execPath, [cli, project, '--body', name, '--stl', join(out, `${name}.stl`)])
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, work))
}

const [target, identityFile = join(HOME, 'egg/identity.json')] = process.argv.slice(2)
if (!target) fail('usage: make-buddy.mjs <new folder> [identity.json]')

const identity = JSON.parse(readFileSync(identityFile, 'utf8'))
const parts = designBuddy(identity, STYLE)
if (!parts) fail(`there is no template for "${identity.species}" with the element "${identity.element}". The templates are: ${SPECIES_NAMES.join(', ')}`)

const cli = findTool()
const root = resolve(target)
const [project, out] = [join(root, 'project'), join(root, 'out')]
for (const folder of [project, out]) {
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
}
for (const part of parts) writeFileSync(join(project, `${part.name}.part.txt`), describePart(part))
writeFileSync(join(project, 'main.asm.txt'), describeAssembly(parts))
writeFileSync(join(project, 'design.json'), JSON.stringify({ v: 1, title: 'Buddy', units: 'metric', couldInjure: false }))
writeFileSync(join(out, 'parts.json'), JSON.stringify(parts.map(({ name, color }) => ({ name, file: `${name}.stl`, color })), null, 1))

try {
  await run(process.execPath, [cli, project, '--picture', join(root, 'look.png'), '--view', 'front,right'], { maxBuffer: 2 ** 26 })
  await exportAll(cli, project, out, parts.map(({ name }) => name))
} catch (error) {
  fail(`the build failed:\n${`${error.stdout ?? ''}${error.stderr ?? error}`.split('\n').filter(line => /error|line \d/i.test(line)).slice(0, 12).join('\n')}`)
}
console.log(`better-buddy: ${identity.species} with ${identity.element}, ${parts.length} parts\npicture: ${join(root, 'look.png')}\nmodel parts: ${out}`)
