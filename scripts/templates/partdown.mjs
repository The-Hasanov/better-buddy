export const describePart = ({ name, color, shapes, detail, blend }) => `partdown 2
part "${name}" {
  material "PLA"
  color "${color}"
  made by print
  or made by print(process: "SLS"), material "PA12"

  shape = sculpt([
    ${shapes.join(',\n    ')}
  ], blend: ${blend}, detail: ${detail})
  frame base = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}
`

export const describeAssembly = parts => `partdown 2
assembly "Buddy" {
${parts.map(({ name }) => `  use ${name} = part("${name}.part")`).join('\n')}

${parts.map(({ name }) => `  joint ${name}_place = fixed(world, ${name}.base, same_way: true)`).join('\n')}
}
`
