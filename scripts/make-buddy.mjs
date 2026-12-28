#!/usr/bin/env node
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { packModel, sculptBuddy } from './build-model.mjs'

const [folder = join(homedir(), '.claude/better-buddy/egg')] = process.argv.slice(2)
const identity = JSON.parse(readFileSync(join(folder, 'identity.json'), 'utf8'))
const sculpted = sculptBuddy(identity)
if (!sculpted) {
  console.error(`there is no template for "${identity.species}" with the element "${identity.element}"`)
  process.exit(1)
}

const unfinished = join(folder, `model.json.${process.pid}`)
writeFileSync(unfinished, JSON.stringify(packModel(sculpted, identity.id)))
renameSync(unfinished, join(folder, 'model.json'))
