/*
 * Music tab tracks. Each track is ambient music (Wave V: "Music, verbal guidance, or subtle
 * sound effects are combined with Hemi-Sync signals"; the Manual's "Metamusic") with a
 * binaural beat underneath. Beats come from the same data as the Training tab:
 * Beta 30 Hz (Army report ¶31), Theta 4-7 Hz (¶3, ¶7), resonance 7 Hz (¶9, ¶32),
 * out-of-body 28.773 Hz (¶31). Storm left / stream right is Asher's design.
 * Tracks loop until you stop them. Nothing here is user-adjustable.
 */
window.MUSIC = {
  carrier: 100,
  levels: { master: 0.9, tones: 0.22, background: 0.85 },
  tracks: [
    {
      id: 'fuji',
      name: 'fuji at dusk',
      mood: 'warm pads · slow bells · soft pink noise',
      beat: 7, beatNote: 'Theta / body resonance, 7 Hz (Army report ¶9, ¶32)',
      mix: { music: { vol: 1, bar: 14 }, pink: 0.08 }
    },
    {
      id: 'storm',
      name: 'storm left · stream right',
      mood: 'rain + thunder in your left ear · flowing water in your right',
      beat: 7, beatNote: 'Theta 7 Hz (Army report ¶3, ¶7)',
      mix: { music: { vol: 0.85, bar: 16, bright: 1000 }, rainL: 0.5, thunderL: 0.7, streamR: 0.55 }
    },
    {
      id: 'drift',
      name: 'theta drift',
      mood: 'deep and slow · for falling asleep',
      beat: 4, beatNote: 'Theta 4 Hz (Army report ¶3)',
      mix: { music: { vol: 1, bar: 22, bright: 800, bellGap: 7, root: 75,
        chords: [[2, 5 / 2, 3, 4], [2, 12 / 5, 3, 18 / 5], [2, 8 / 3, 10 / 3, 4], [15 / 8, 9 / 4, 3, 15 / 4]],
        bass: [1, 6 / 5, 4 / 3, 1] }, rain: 0.25 }
    },
    {
      id: 'surf',
      name: 'sea surf',
      mood: 'waves rolling in · open chords',
      beat: 7, beatNote: 'Theta 7 Hz with sea surf (Army report ¶7)',
      mix: { music: { vol: 0.9, bar: 18, root: 90 }, surf: 0.5 }
    },
    {
      id: 'awake',
      name: 'awake',
      mood: 'brighter · faster chords · for focus',
      beat: 30, beatNote: 'Beta 30 Hz, normal waking (Army report ¶31)',
      mix: { music: { vol: 0.95, bar: 8, bright: 2000, bellGap: 2, bell: 0.1, root: 120 }, white: 0.03 }
    },
    {
      id: 'obe',
      name: 'out of body',
      mood: 'floating · wide and strange',
      beat: 28.773, beatNote: 'Out-of-body tape, 28.773 Hz (Army report ¶31)',
      mix: { music: { vol: 0.95, bar: 12, bright: 1600, root: 110,
        chords: [[2, 9 / 4, 3, 4], [2, 5 / 2, 45 / 16, 15 / 4], [9 / 4, 8 / 3, 27 / 8, 9 / 2], [2, 7 / 3, 3, 7 / 2]],
        bass: [1, 9 / 8, 4 / 3, 7 / 6] }, pink: 0.06 }
    }
  ]
};
