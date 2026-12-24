import type { Act, Stats } from '../types'
import { ACT_TICKS, liveOneTick, newborn, startAct } from './behavior'
import type { Life } from './behavior'
import { ASH_TICKS } from './ashes'
import { BALL_RADIUS, PLATFORM_HEIGHT, SWING_TOP } from './equipment'

type Random = () => number
export type Spot = { x: number; y: number }
export type Station = 'slide' | 'swing'
type Task =
  | { kind: 'rest'; ticks: number }
  | { kind: 'go'; to: Spot; isRunning: boolean; next: Task; ticks?: number }
  | { kind: 'ride'; station: Station; tick: number }
  | { kind: 'chase'; friendId: string; ticks: number }
  | { kind: 'flee'; friendId: string; ticks: number; to: Spot }
  | { kind: 'meet'; friendId: string; ticks: number }
  | { kind: 'kick'; passes: number }
  | { kind: 'fetch' }
  | { kind: 'snack'; appleId: number; ticks: number; biteTick: number | null }
  | { kind: 'nap'; ticks: number }
  | { kind: 'vanish'; tick: number; words: string }

export type Guest = { id: string; stats: Stats }
export type Player = Guest & { x: number; y: number; z: number; facing: number; roll: number; stride: number; life: Life; task: Task }
type Ball = Spot & { z: number; speedX: number; speedY: number; speedZ: number; roll: number; throwTick: number | null }
type Apple = Spot & { id: number; z: number; speedZ: number; place: 'tree' | 'grass' | 'mouth' | 'gone'; goneTicks: number }
export type PlayNews = { kind: 'catch' | 'eat'; playerId: string }
export type World = { tick: number; halfWidth: number; players: readonly Player[]; ball: Ball; apples: readonly Apple[]; news: readonly PlayNews[] }

export const GOODBYE_TICKS = ACT_TICKS.farewell + 2
export const VANISH_TICKS = GOODBYE_TICKS + ASH_TICKS
const DEPTH = 3.75
const WALK = 0.075
const RUN = 0.15
const EDGE = 0.6
const NEAREST = 0.97
const FARTHEST = 0.34
const TURN_EASE = 0.35
const SWING_LENGTH = 1.4
const SWING_SPEED = 0.19
const GRAVITY = 0.035
const FLIGHT_TICKS = 13
const HAND: { y: number; z: number } = { y: 0.97, z: 0.6 }
const EARLIEST_CATCH = 7
const CATCH_REACH = 0.65
const CATCH_HEIGHT = 0.9
const LONGEST_FETCH = 150
const MOST_PASSES = 5
const APPLE_BRANCHES = [{ x: -0.55, z: 1.45 }, { x: 0.12, z: 1.85 }, { x: 0.6, z: 1.55 }] as const
const APPLE_ROLL = 0.02
const APPLE_REST_HEIGHT = 0.1
const APPLE_REACH = 0.55
const MOUTH_HEIGHT = 0.45
const BITE_TICKS = 24
const REGROW_TICKS = 300
const SHAKE_REACH = 0.5
const CATCH_DISTANCE = 1.15
const PERSONAL_SPACE = 1.05
const FASTEST_SIDESTEP = 0.16
const CURVE = 0.7
const PATIENT_TICKS = 50
const NEAR_ENOUGH = 0.6
const LONGEST_WALK = 160
const SLIDE = { climb: 16, sit: 21, land: 32 } as const
const RIDE_TICKS: Record<Station, number> = { slide: 36, swing: 130 }
const PARTY_ACTS: readonly Act[] = ['dance', 'giggle', 'cuddle', 'joy', 'wave']
const STOPPING_ACTS: readonly (Act | null)[] = ['wave', 'cuddle', 'giggle', 'startle']

const PLACES: Record<Station | 'tree' | 'nest' | 'gift', { side: number; y: number }> = {
  tree: { side: -0.88, y: 0.06 },
  slide: { side: -0.5, y: 0.14 },
  swing: { side: 0.58, y: 0.12 },
  nest: { side: 0.84, y: 0.78 },
  gift: { side: -0.84, y: 0.78 },
}

export const placeOf = (halfWidth: number, name: keyof typeof PLACES): Spot => ({ x: PLACES[name].side * halfWidth, y: PLACES[name].y })

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const keepOnLawn = (halfWidth: number, { x, y }: Spot): Spot => ({ x: clamp(x, EDGE - halfWidth, halfWidth - EDGE), y: clamp(y, FARTHEST, NEAREST) })
const pick = <T>(items: readonly T[], random: Random): T | undefined => items[Math.floor(random() * items.length)]
const distance = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, (b.y - a.y) * DEPTH)
const rest = (ticks: number): Task => ({ kind: 'rest', ticks })
const lawnSpot = (halfWidth: number, random: Random) => keepOnLawn(halfWidth, { x: (random() * 1.3 - 0.65) * halfWidth, y: 0.42 + random() * 0.55 })

const hangApple = (halfWidth: number, id: number): Apple => {
  const { x, y } = placeOf(halfWidth, 'tree')
  const branch = APPLE_BRANCHES[id]!

  return { id, x: x + branch.x, y: y + 0.001, z: branch.z, speedZ: 0, place: 'tree', goneTicks: 0 }
}

export const openPlayground = (halfWidth: number): World => ({
  tick: 0, halfWidth, players: [], apples: APPLE_BRANCHES.map((_, id) => hangApple(halfWidth, id)), news: [], ball: { x: halfWidth * 0.2, y: 0.6, z: 0, speedX: 0, speedY: 0, speedZ: 0, roll: 0, throwTick: null },
})

const arrive = ({ id, stats }: Guest, at: number, count: number, halfWidth: number, random: Random): Player => ({
  id, stats, ...keepOnLawn(halfWidth, { x: (((at + 0.5) / count) * 1.3 - 0.65) * halfWidth, y: 0.45 + ((at * 0.37) % 0.5) }),
  z: 0, facing: 0, roll: 0, stride: 0, life: { ...newborn(), tick: Math.floor(random() * 60) }, task: rest(4 + Math.floor(random() * 25)),
})

export const welcomeGuests = (world: World, guests: readonly Guest[], halfWidth: number, random: Random): World => {
  const vanishing = world.players.filter(({ id, task }) => task.kind === 'vanish' && task.tick < VANISH_TICKS && guests.every(guest => guest.id !== id))
  const players = [...guests.map((guest, at) => world.players.find(({ id }) => id === guest.id) ?? arrive(guest, at, guests.length, halfWidth, random)), ...vanishing]
  const isSameSize = halfWidth === world.halfWidth

  return {
    ...world,
    halfWidth,
    players: isSameSize ? players : players.map(player => ({ ...player, ...keepOnLawn(halfWidth, player), task: player.task.kind === 'vanish' ? player.task : rest(5) })),
    ball: { ...world.ball, ...(isSameSize ? {} : keepOnLawn(halfWidth, world.ball)) },
    apples: isSameSize ? world.apples : world.apples.map(({ id }) => hangApple(halfWidth, id)),
  }
}

const change = (world: World, playerId: string, patch: Partial<Player>): World => ({
  ...world, players: world.players.map(player => (player.id === playerId ? { ...player, ...patch } : player)),
})

export const cuePlayer = (world: World, playerId: string, act: Act): World => {
  const player = world.players.find(({ id }) => id === playerId)

  return player ? change(world, playerId, { life: startAct(player.life, act), task: player.task.kind === 'nap' ? rest(30) : player.task }) : world
}

export const sendToVoid = (world: World, playerId: string, words: string): World => {
  const player = world.players.find(({ id }) => id === playerId)

  return player && player.task.kind !== 'vanish' ? change(world, playerId, { task: { kind: 'vanish', tick: 0, words }, life: startAct(player.life, 'farewell') }) : world
}

const lastTaskOf = (task: Task): Task => (task.kind === 'go' ? lastTaskOf(task.next) : task)
const isTaken = ({ players }: World, station: Station) =>
  players.some(({ task }) => {
    const last = lastTaskOf(task)

    return last.kind === 'ride' && last.station === station
  })
const isFree = ({ task }: Player) => task.kind === 'rest' || (task.kind === 'go' && task.next.kind === 'rest')

const goRide = (halfWidth: number, station: Station): Task => {
  const { x, y } = placeOf(halfWidth, station)
  const to = station === 'slide' ? { x: x - 1.15, y: y + 0.02 } : { x, y: y + 0.12 }

  return { kind: 'go', to, isRunning: true, next: { kind: 'ride', station, tick: 0 } }
}

type Idea = { weight: number; start: () => World }

const ideasFor = (world: World, player: Player, random: Random): Idea[] => {
  const { halfWidth, players, ball } = world
  const { energy, kindness, curiosity, cheek, courage } = player.stats
  const friend = pick(players.filter(other => other.id !== player.id && isFree(other)), random)
  const assign = (task: Task) => change(world, player.id, { task })
  const isFreeStation = (station: Station) => !isTaken(world, station)
  const isBallFree = ball.throwTick === null && Math.hypot(ball.speedX, ball.speedY) < 0.02 && !players.some(({ task }) => task.kind === 'kick')

  return [
    { weight: 30, start: () => assign({ kind: 'go', to: lawnSpot(halfWidth, random), isRunning: false, next: rest(10 + Math.floor(random() * 30)) }) },
    { weight: 60 - energy * 0.5, start: () => assign({ kind: 'go', to: { x: placeOf(halfWidth, 'tree').x + 0.5 + random(), y: 0.36 + random() * 0.12 }, isRunning: false, next: { kind: 'nap', ticks: 160 } }) },
    ...(isFreeStation('slide') ? [{ weight: 40 + courage * 0.5, start: () => assign(goRide(halfWidth, 'slide')) }] : []),
    ...(isFreeStation('swing') ? [{ weight: 40 + curiosity * 0.5, start: () => assign(goRide(halfWidth, 'swing')) }] : []),
    ...(isBallFree ? [{ weight: 60 + energy * 0.4, start: () => assign({ kind: 'kick', passes: 0 }) }] : []),
    ...(friend
      ? [
          {
            weight: 40 + cheek * 0.6,
            start: () =>
              change(assign({ kind: 'chase', friendId: friend.id, ticks: 90 }), friend.id, {
                task: { kind: 'flee', friendId: player.id, ticks: 90, to: lawnSpot(halfWidth, random) },
              }),
          },
          {
            weight: 40 + kindness * 0.8,
            start: () => change(assign({ kind: 'meet', friendId: friend.id, ticks: 110 }), friend.id, { task: { kind: 'meet', friendId: player.id, ticks: 110 } }),
          },
        ]
      : []),
  ]
}

const haveIdea = (world: World, player: Player, random: Random): World => {
  const ideas = ideasFor(world, player, random)
  let left = random() * ideas.reduce((sum, { weight }) => sum + weight, 0)
  const chosen = ideas.find(({ weight }) => (left -= weight) < 0) ?? ideas[0]!

  return chosen.start()
}

const angleTo = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, (to.y - from.y) * DEPTH) * 0.85
const turnToward = (facing: number, wanted: number) => facing + (wanted - facing) * TURN_EASE

const walk = (player: Player, to: Spot, isRunning: boolean, halfWidth: number): Partial<Player> => {
  if (STOPPING_ACTS.includes(player.life.act)) return { stride: 0, facing: turnToward(player.facing, 0) }

  const step = (isRunning ? RUN : WALK) * (0.8 + player.stats.energy / 250)
  const share = Math.min(1, step / Math.max(step, distance(player, to)))
  const spot = { x: player.x + (to.x - player.x) * share, y: player.y + (to.y - player.y) * share }

  return { x: clamp(spot.x, -halfWidth, halfWidth), y: spot.y, z: 0, roll: 0, stride: isRunning ? 1.2 : 0.8, facing: turnToward(player.facing, angleTo(player, to)) }
}

const stand = (player: Player, facing = 0): Partial<Player> => ({ stride: 0, roll: 0, z: player.z * 0.5, facing: turnToward(player.facing, facing) })

export const swingAngle = (tick: number) => Math.sin(tick * SWING_SPEED) * 0.62 * Math.min(1, tick / 25, Math.max(0, RIDE_TICKS.swing - tick) / 20)

const slidePose = (tick: number) => {
  if (tick < SLIDE.climb) return { x: -1.12 + (tick / SLIDE.climb) * 0.45, z: (tick / SLIDE.climb) * PLATFORM_HEIGHT, roll: 0.1, stride: 1 }
  if (tick < SLIDE.sit) return { x: -0.67 + ((tick - SLIDE.climb) / (SLIDE.sit - SLIDE.climb)) * 0.3, z: PLATFORM_HEIGHT, roll: 0, stride: 0 }

  const progress = Math.min(1, (tick - SLIDE.sit) / (SLIDE.land - SLIDE.sit)) ** 1.6

  return { x: -0.37 + progress * 1.5, z: PLATFORM_HEIGHT * (1 - progress) + 0.12 * progress, roll: -0.3 * (1 - progress), stride: 0 }
}

const swingPose = (tick: number) => {
  const angle = swingAngle(tick)

  return { x: -Math.sin(angle) * SWING_LENGTH, z: SWING_TOP - Math.cos(angle) * SWING_LENGTH, roll: angle, stride: 0 }
}

const RIDES: Record<Station, { poseAt: (tick: number) => Pick<Player, 'x' | 'z' | 'roll' | 'stride'>; facing: number; joyTicks: readonly number[] }> = {
  slide: { poseAt: slidePose, facing: 0.95, joyTicks: [SLIDE.sit] },
  swing: { poseAt: swingPose, facing: 0.75, joyTicks: [30, 80] },
}

const ride = (world: World, player: Player, { station, tick }: Extract<Task, { kind: 'ride' }>): World => {
  const { x, y } = placeOf(world.halfWidth, station)
  if (tick >= RIDE_TICKS[station]) return change(world, player.id, { y: Math.max(FARTHEST, y + 0.16), roll: 0, task: rest(8) })

  const { poseAt, facing, joyTicks } = RIDES[station]
  const pose = poseAt(tick + 1)
  const life = joyTicks.includes(tick + 1) ? startAct(player.life, 'joy') : player.life

  return change(world, player.id, { ...pose, facing, x: x + pose.x, y: y + 0.01, life, task: { kind: 'ride', station, tick: tick + 1 } })
}

const chase = (world: World, player: Player, task: Extract<Task, { kind: 'chase' }>): World => {
  const friend = world.players.find(({ id }) => id === task.friendId)
  if (friend?.task.kind !== 'flee' || task.ticks <= 0) return change(world, player.id, { task: rest(10) })

  if (distance(player, friend) < CATCH_DISTANCE) {
    const caught = change(world, player.id, { stride: 0, life: startAct(player.life, 'joy'), task: rest(18) })

    return change(caught, friend.id, { stride: 0, life: startAct(friend.life, 'giggle'), task: rest(18) })
  }

  return change(world, player.id, { ...walk(player, friend, true, world.halfWidth), task: { ...task, ticks: task.ticks - 1 } })
}

const flee = (world: World, player: Player, task: Extract<Task, { kind: 'flee' }>, random: Random): World => {
  const chaser = world.players.find(({ id }) => id === task.friendId)
  if (chaser?.task.kind !== 'chase' || task.ticks <= 0) return change(world, player.id, { task: rest(10) })

  const to = distance(player, task.to) < 0.3 ? lawnSpot(world.halfWidth, random) : task.to

  return change(world, player.id, { ...walk(player, to, true, world.halfWidth), task: { ...task, to, ticks: task.ticks - 1 } })
}

const meet = (world: World, player: Player, task: Extract<Task, { kind: 'meet' }>, random: Random): World => {
  const friend = world.players.find(({ id }) => id === task.friendId)
  if (friend?.task.kind !== 'meet' || task.ticks <= 0) return change(world, player.id, { task: rest(10) })

  const side = player.x < friend.x || (player.x === friend.x && player.id < friend.id) ? -1 : 1
  const middle = keepOnLawn(world.halfWidth - EDGE, { x: (player.x + friend.x) / 2, y: (player.y + friend.y) / 2 })
  const mySpot = { x: middle.x + side * 0.55, y: middle.y }
  if (distance(player, mySpot) > 0.12) return change(world, player.id, walk(player, mySpot, false, world.halfWidth))

  const life = player.life.act ? player.life : startAct(player.life, pick(PARTY_ACTS, random)!)

  return change(world, player.id, { ...stand(player, -side * 0.6), life, task: { ...task, ticks: task.ticks - 1 } })
}

const kick = (world: World, player: Player, { passes }: Extract<Task, { kind: 'kick' }>, random: Random): World => {
  const { ball, halfWidth } = world
  if (distance(player, ball) > 0.4) return change(world, player.id, walk(player, ball, true, halfWidth))
  if (ball.z > 0.4) return change(world, player.id, stand(player, angleTo(player, ball)))

  const friend = pick(world.players.filter(other => other.id !== player.id && isFree(other)), random)
  const target = friend ?? lawnSpot(halfWidth, random)
  const force = 0.09 * Math.min(1, 2 / Math.max(0.5, distance(ball, target)))
  const kicked: World = {
    ...change(world, player.id, { stride: 0, life: startAct(player.life, 'joy'), task: rest(20) }),
    ball: { ...ball, z: 0.05, speedX: (target.x - ball.x) * force, speedY: (target.y - ball.y) * force, speedZ: 0.2 },
  }

  return friend && passes < MOST_PASSES ? change(kicked, friend.id, { task: { kind: 'kick', passes: passes + 1 } }) : kicked
}

const tossTo = (ball: Ball, from: Spot & { z: number }, to: Spot): Ball => ({
  ...ball,
  ...from,
  speedX: (to.x - from.x) / FLIGHT_TICKS,
  speedY: (to.y - from.y) / FLIGHT_TICKS,
  speedZ: (GRAVITY * FLIGHT_TICKS) / 2 - from.z / FLIGHT_TICKS,
})

const callToBall = (player: Player): Player => ({ ...player, z: 0, roll: 0, life: { ...player.life, act: null, isAsleep: false }, task: { kind: 'fetch' } })

export const throwBall = (world: World, spot: Spot, isInvited: (player: Player) => boolean): World => {
  const target = keepOnLawn(world.halfWidth, spot)

  return {
    ...world,
    ball: { ...tossTo(world.ball, { x: target.x * 0.4, ...HAND }, target), throwTick: 0 },
    players: world.players.map(player => (isInvited(player) && player.task.kind !== 'vanish' ? callToBall(player) : player)),
  }
}

export const isAwakeOnLawn = ({ task }: Player) => task.kind !== 'ride' && task.kind !== 'nap' && task.kind !== 'snack'

const fetch = (world: World, player: Player): World => {
  const { ball, halfWidth } = world
  if (ball.throwTick === null) return change(world, player.id, { stride: 0, task: rest(12) })

  const isNear = distance(player, ball) < CATCH_REACH
  if (isNear && ball.z < CATCH_HEIGHT && ball.throwTick >= EARLIEST_CATCH) {
    const backToHand = tossTo(ball, { x: player.x, y: player.y, z: CATCH_HEIGHT }, { x: player.x * 0.4, y: HAND.y })
    const caught = change(world, player.id, { stride: 0, life: startAct(player.life, 'joy'), task: rest(26) })

    return { ...caught, ball: { ...backToHand, throwTick: null }, news: [...world.news, { kind: 'catch', playerId: player.id }] }
  }

  return change(world, player.id, isNear ? stand(player, angleTo(player, ball)) : walk(player, ball, true, halfWidth))
}

const changeApple = (world: World, appleId: number, patch: Partial<Apple>): World => ({
  ...world, apples: world.apples.map(apple => (apple.id === appleId ? { ...apple, ...patch } : apple)),
})

export const shakeAppleNear = (world: World, x: number, z: number): World | null => {
  const reachOf = (apple: Apple) => Math.hypot(apple.x - x, apple.z - z)
  const apple = world.apples.filter(({ place }) => place === 'tree').toSorted((a, b) => reachOf(a) - reachOf(b))[0]

  return apple && reachOf(apple) < SHAKE_REACH ? changeApple(world, apple.id, { place: 'grass' }) : null
}

const isWantedBy = ({ id }: Apple) => ({ task }: Player) => task.kind === 'snack' && task.appleId === id

const offerApples = (world: World): World =>
  world.apples.reduce((now, apple) => {
    if (apple.place !== 'grass' || now.players.some(isWantedBy(apple))) return now

    const canCome = (player: Player) => isAwakeOnLawn(player) && player.task.kind !== 'fetch' && player.task.kind !== 'vanish'
    const nearest = now.players.filter(canCome).toSorted((a, b) => distance(a, apple) - distance(b, apple))[0]

    return nearest ? change(now, nearest.id, { task: { kind: 'snack', appleId: apple.id, ticks: 0, biteTick: null } }) : now
  }, world)

const snack = (world: World, player: Player, task: Extract<Task, { kind: 'snack' }>): World => {
  const { appleId, ticks, biteTick } = task
  const apple = world.apples.find(({ id }) => id === appleId)!

  if (biteTick === null) {
    const isInReach = apple.z <= APPLE_REST_HEIGHT && distance(player, apple) < (ticks > PATIENT_TICKS ? NEAR_ENOUGH * 2 : APPLE_REACH)
    if (!isInReach) return change(world, player.id, { ...walk(player, apple, true, world.halfWidth), task: { ...task, ticks: ticks + 1 } })

    return change(world, player.id, { stride: 0, life: startAct(player.life, 'cuddle'), task: { ...task, biteTick: 0 } })
  }
  if (biteTick >= BITE_TICKS) {
    const eaten = changeApple(world, appleId, { place: 'gone', goneTicks: 0 })

    return change({ ...eaten, news: [...world.news, { kind: 'eat', playerId: player.id }] }, player.id, { life: startAct(player.life, 'joy'), task: rest(20) })
  }

  const held = changeApple(world, appleId, { place: 'mouth', x: player.x + Math.sin(player.facing) * 0.3, y: player.y + 0.001, z: MOUTH_HEIGHT, speedZ: 0 })

  return change(held, player.id, { ...stand(player, 0.4), task: { ...task, biteTick: biteTick + 1 } })
}

const moveApple = (world: World) => (apple: Apple): Apple => {
  if (apple.place === 'gone') return apple.goneTicks >= REGROW_TICKS ? hangApple(world.halfWidth, apple.id) : { ...apple, goneTicks: apple.goneTicks + 1 }
  if (apple.place === 'mouth') return world.players.some(isWantedBy(apple)) ? apple : { ...apple, place: 'grass' }
  if (apple.place === 'tree' || apple.z <= APPLE_REST_HEIGHT) return apple

  const lawn = keepOnLawn(world.halfWidth, apple)

  return {
    ...apple,
    x: apple.x + (lawn.x - apple.x) * 0.2,
    y: Math.min(FARTHEST, apple.y + APPLE_ROLL),
    z: Math.max(APPLE_REST_HEIGHT, apple.z + apple.speedZ),
    speedZ: apple.speedZ - GRAVITY,
  }
}

const goThere = (world: World, player: Player, task: Extract<Task, { kind: 'go' }>): World => {
  const { ticks = 0, to, isRunning, next } = task
  if (distance(player, to) < (ticks > PATIENT_TICKS ? NEAR_ENOUGH : 0.05)) return change(world, player.id, { stride: 0, task: next })
  if (ticks > LONGEST_WALK) return change(world, player.id, { stride: 0, task: rest(10) })

  return change(world, player.id, { ...walk(player, to, isRunning, world.halfWidth), task: { ...task, ticks: ticks + 1 } })
}

const doTask = (world: World, player: Player, random: Random): World => {
  const { task } = player

  switch (task.kind) {
    case 'rest':
      if (task.ticks <= 0 && player.life.act === null) return haveIdea(world, player, random)

      return change(world, player.id, { ...stand(player), task: rest(task.ticks - 1) })
    case 'go':
      return goThere(world, player, task)
    case 'ride':
      return ride(world, player, task)
    case 'chase':
      return chase(world, player, task)
    case 'flee':
      return flee(world, player, task, random)
    case 'meet':
      return meet(world, player, task, random)
    case 'kick':
      return kick(world, player, task, random)
    case 'fetch':
      return fetch(world, player)
    case 'snack':
      return snack(world, player, task)
    case 'nap':
      if (task.ticks <= 0) return change(world, player.id, { life: startAct(player.life, 'stretch'), task: rest(20) })

      return change(world, player.id, { ...stand(player), life: { ...player.life, act: null, isAsleep: true }, task: { kind: 'nap', ticks: task.ticks - 1 } })
    case 'vanish':
      return change(world, player.id, { ...stand(player), task: { ...task, tick: Math.min(VANISH_TICKS, task.tick + 1) } })
  }
}

const rollBall = ({ ball, halfWidth }: World): Ball => {
  const x = ball.x + ball.speedX
  const y = ball.y + ball.speedY
  const z = Math.max(0, ball.z + ball.speedZ)
  const isOnGround = z === 0
  const grip = isOnGround ? 0.9 : 0.99
  const spot = keepOnLawn(halfWidth, { x, y })

  return {
    ...spot,
    z,
    speedX: ball.speedX * grip * (spot.x === x ? 1 : -0.7),
    speedY: ball.speedY * grip * (spot.y === y ? 1 : -0.7),
    speedZ: isOnGround ? Math.abs(ball.speedZ) * (Math.abs(ball.speedZ) > 0.05 ? 0.55 : 0) : ball.speedZ - GRAVITY,
    roll: ball.roll + ball.speedX / BALL_RADIUS,
    throwTick: ball.throwTick === null || ball.throwTick >= LONGEST_FETCH ? null : ball.throwTick + 1,
  }
}

const isOnFoot = ({ task }: Player) => task.kind !== 'ride' && task.kind !== 'vanish'

const sidestep = (player: Player, other: Player, order: number): Spot => {
  const away = { x: player.x - other.x, y: (player.y - other.y) * DEPTH }
  const gap = Math.hypot(away.x, away.y)
  const direction = gap > 0.01 ? Math.atan2(away.y, away.x) : order * Math.PI
  const push = Math.min(FASTEST_SIDESTEP, (PERSONAL_SPACE - gap) / 2)

  return { x: Math.cos(direction + CURVE) * push, y: (Math.sin(direction + CURVE) * push) / DEPTH }
}

const giveSpace = (world: World): World => ({
  ...world,
  players: world.players.map((player, at) => {
    if (!isOnFoot(player)) return player

    const steps = world.players.flatMap((other, otherAt) =>
      otherAt !== at && other.task.kind !== 'vanish' && distance(player, other) < PERSONAL_SPACE ? [sidestep(player, other, Number(at > otherAt))] : [],
    )
    const x = steps.reduce((sum, step) => sum + step.x, player.x)
    const y = steps.reduce((sum, step) => sum + step.y, player.y)

    return steps.length === 0 ? player : { ...player, x: clamp(x, EDGE - world.halfWidth, world.halfWidth - EDGE), y: clamp(y, Math.min(player.y, FARTHEST), NEAREST) }
  }),
})

const breathe = (player: Player, talkingId: string | null): Player => {
  const isIdle = player.task.kind === 'rest'
  const life = { ...player.life, lastStir: player.life.tick, nextFidget: isIdle ? player.life.nextFidget : Infinity }
  const next = liveOneTick(life, { isWorking: false, isTyping: false, isTalking: player.id === talkingId, pointer: null, stats: player.stats, isOnPlayground: true })

  return { ...player, life: { ...next, nextFidget: isIdle && next.nextFidget === Infinity ? next.tick + 60 : next.nextFidget } }
}

export const playOneTick = (world: World, talkingId: string | null, random: Random): World => {
  const start = offerApples({ ...world, news: [] })
  const played = start.players.reduce((now, { id }) => doTask(now, now.players.find(player => player.id === id)!, random), start)
  const settled = giveSpace({ ...played, tick: world.tick + 1, ball: rollBall(played), apples: played.apples.map(moveApple(played)) })

  return { ...settled, players: settled.players.map(player => breathe(player, talkingId)) }
}
