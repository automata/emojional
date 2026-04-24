# Emojional DSL

A tiny emoji-only DSL for audio synthesis and music composition.

Goal:
- use only emojis as the source code
- make it easy to type in the emoji editor
- support sounds, filters, notes, rhythm, sequencing, and structure

---

## 1. Core idea

A composition is written as **lines of emoji chains**.

Each line is one musical lane.

General shape:

`SOURCE → EFFECT → EFFECT → SEQUENCER`

In emoji form:

`🥁 🔥 🌟 🔁`

Meaning:
- `🥁` = sound source
- `🔥` = distortion
- `🌟` = reverb
- `🔁` = loop the pattern

Emojis are read **left to right**.
Each line plays independently.
New line = new lane/track.

---

## 2. Syntax rules

## 2.1 Lines
- one line = one track
- lines play in parallel
- empty lines are ignored

Example:

`🥁 🎯 ⭐ 🎯`
`🌊 📉 🔁`
`⚡ 🌀 🌟 🎲`

---

## 2.2 Token groups

There are 6 kinds of emojis:

1. **Sources** – make sound
2. **Effects** – transform sound
3. **Pitch** – choose note/register
4. **Timing** – when things happen
5. **Modifiers** – change intensity/length/variation
6. **Structure** – loop, branch, stop

---

## 3. Vocabulary

## 3.1 Sources

### Drum / sample / synth sources
- `🥁` kick
- `🎯` snare / short hit
- `⭐` hi-hat / tick
- `🌊` bass
- `⚡` lead synth
- `☁️` pad
- `💎` pluck
- `🔔` bell
- `🌪️` noise
- `🌋` sub bass

Rule:
A line should usually start with a source.
If multiple sources appear on one line, they are layered or triggered in sequence depending on the sequencer.

Example:
- `🥁` = kick track
- `🌊 📉` = bass through lowpass
- `⚡ 🌟` = lead with reverb

---

## 3.2 Effects / filters

- `🌟` reverb
- `🔄` delay
- `🔥` distortion
- `🌀` chorus
- `📉` lowpass filter
- `📈` highpass filter
- `🤖` bitcrusher
- `👻` phaser

Rule:
Effects apply to the closest source on their left.
Order matters.

Examples:
- `⚡ 🌟 🔄` = lead into reverb into delay
- `🌊 📉 🔥` = bass lowpassed, then distorted

---

## 3.3 Sequencing

- `🎯` trigger once at step position
- `🔁` repeat the pattern
- `🎲` randomize trigger or note choice
- `🚪` gate / shorten notes / add rests

Rule:
A sequencer emoji changes how the line is played.
If omitted, the line is played as a simple left-to-right repeating pattern.

Examples:
- `🥁 🔁` = repeating kick pattern
- `💎 🎲` = randomized pluck events
- `☁️ 🚪` = gated pad

---

## 3.4 Time grid

Time is implied by position in the line.

Each emoji slot = one step.
Default grid = 16 steps per loop.

So this line:

`🥁 ⭐ 🎯 ⭐`

means:
- step 1 = kick
- step 2 = hat
- step 3 = snare
- step 4 = hat

If the line is shorter than 16 steps, it loops.
If longer than 16 steps, it wraps or expands depending on engine mode.
Default: expand to nearest multiple of 4.

---

## 3.5 Rests and spacing

Use visual gaps in the editor as timing.
To make rests explicit, reserve:

- `⬛` rest / silence

Examples:
- `🥁 ⬛ 🎯 ⬛` = kick on 1, snare on 3
- `⭐ ⭐ ⬛ ⭐` = syncopated hat line

---

## 3.6 Pitch

Use vertical position by line, plus optional pitch emojis.

### Pitch emojis
- `🔻` go down one scale degree or octave region
- `🔺` go up one scale degree or octave region
- `◼️` hold current pitch
- `🎹` quantize to current scale

Examples:
- `🌊 🔻 🔻 🔁` = low repeating bass
- `⚡ 🔺 🔺 🌟` = higher lead with reverb
- `💎 🎹` = pluck snapped to scale

Rule:
Pitch modifiers affect the nearest melodic source on their left.
Percussive sources ignore pitch unless mapped by the engine.

---

## 3.7 Dynamics and articulation

- `🫧` soft / lower velocity
- `💥` loud / accent
- `📏` longer note
- `✂️` shorter note
- `🫀` pulse / sidechain feel

Examples:
- `⚡ 💥 🌟` = accented lead hit
- `☁️ 📏 🌟` = long reverbed pad
- `💎 ✂️ 🔄` = short pluck with delay

---

## 3.8 Global controls

These are usually placed on their own line.

- `🏁` start song
- `🛑` stop song
- `🐢` slower tempo
- `🏃` faster tempo
- `🌞` major / bright scale
- `🌚` minor / dark scale
- `🏠` root note reset

Examples:
- `🏁 🌚 🐢` = start, minor mode, slower tempo
- `🏁 🌞 🏃` = start, major mode, faster tempo

Rule:
Global lines affect all tracks below them until another global control overrides them.

---

## 4. Semantics

## 4.1 Simple reading model

Each line is interpreted in this order:

1. identify source emojis
2. apply effects to the source(s)
3. read step positions left-to-right
4. apply timing/sequencer behavior
5. loop the result

---

## 4.2 Layering

If several source emojis appear next to each other before a sequencer, they form a layered instrument stack.

Example:

`🌊 🌋 📉 🔁`

Meaning:
- bass + sub layered
- both through lowpass
- repeated as one pattern

---

## 4.3 Randomness

`🎲` can modify:
- trigger chance
- note choice
- effect amount
- sample variation

Default meaning:
- on drum lines: probabilistic trigger
- on melodic lines: random note from current scale

Examples:
- `⭐ 🎲` = randomized hi-hat hits
- `⚡ 🎲 🌟` = random lead notes with reverb

---

## 4.4 Gate

`🚪` means gate the source or pattern.

Default:
- 50% step length
- optional on/off pattern if repeated

Examples:
- `☁️ 🚪` = choppy pad
- `⚡ 🚪 🔄` = gated lead with delay

---

## 5. Grammar

Human-readable grammar:

```text
song        := line+
line        := global_line | track_line
global_line := global+
track_line  := token+
token       := source | effect | sequencer | pitch | dynamic | rest
```

Interpretation constraints:
- source should appear before effects
- effects modify nearest source/group on the left
- sequencers modify the phrase or source group they follow
- rests occupy time slots
- repeated emojis intensify meaning or repeat events

---

## 6. Repetition rules

Repeated emojis are meaningful.

Examples:
- `🔥🔥` = more distortion than `🔥`
- `🌟🌟🌟` = huge reverb
- `💥💥` = stronger accent
- `🔁🔁` = longer loop cycle or stronger repeat binding
- `🎲🎲` = more randomness

---

## 7. Structural conventions

## 7.1 Sections
Use headings made of emojis on isolated lines:
- `🅰️` section A
- `🅱️` section B
- `🌉` bridge
- `🏁` intro/start
- `🎬` outro

Example:

`🅰️`
`🥁 ⬛ 🎯 ⬛`
`🌊 📉 🔁`

`🅱️`
`🥁 ⭐ 🎯 ⭐`
`⚡ 🔺 🌟 🔄`

These section markers are metadata unless the engine chooses to arrange them.

---

## 8. Examples

## 8.1 Basic beat

`🥁 ⬛ 🎯 ⬛ ⭐ ⭐ ⭐ ⭐ 🔁`

Meaning:
- kick, rest, snare, rest
- hats on later steps
- loop it

---

## 8.2 Ambient pad

`☁️ 📏 🌟🌟 👻 🔁`

Meaning:
- long pad
- lots of reverb
- phaser
- loop

---

## 8.3 Acid-ish bass

`🌊 📉 🔥 🔻 🎲 🔁`

Meaning:
- bass source
- lowpass
- distortion
- lower register
- random variation
- loop

---

## 8.4 Bell arpeggio

`🔔 🔺 🔺 🎹 🔄 🌟 🔁`

Meaning:
- bell
- move pitch upward
- quantize to scale
- add delay and reverb
- loop

---

## 8.5 Noise sweep

`🌪️ 📈 🔄 🎲`

Meaning:
- noise source
- highpass
- delay
- random movement

---

## 9. Suggested engine mapping

A practical implementation can map emoji lines like this:

- x-position in editor = step index
- y-position / line number = track number or pitch region
- adjacency = effect chain
- newline = separate track
- visual gap or `⬛` = rest
- repeated emojis = intensity or repetition

This fits the current editor well:
- emojis already exist as tokens
- Enter already creates lines
- drag/reorder already edits sequence positions

---

## 10. Minimal valid programs

### One-shot
`🥁`

### Beat loop
`🥁 ⬛ 🎯 ⬛ 🔁`

### Melodic loop
`⚡ 🔺 🌟 🔄 🔁`

### Texture
`☁️ 🌟 👻`

---

## 11. Future extensions

Possible additional emojis later:
- `🎚️` macro knob / automation lane
- `📦` sample pack selector
- `🎛️` mixer control
- `🧬` modulation
- `🪜` arpeggiator
- `🪩` swing
- `📍` fixed note
- `🔇` mute
- `🎙️` vocal sample

---

## 12. Summary

The DSL is based on a few simple ideas:
- emojis are the syntax
- left-to-right order defines audio flow and time
- lines are tracks
- newline is structure
- repeated emojis intensify behavior
- adjacency defines routing

Canonical mental model:

`[sound] [optional pitch/dynamics] [optional effects] [optional sequencing]`

Example:

`⚡ 🔺 💥 🌟 🔄 🔁`

reads as:
- lead synth
- higher pitch
- accented
- reverb
- delay
- loop
