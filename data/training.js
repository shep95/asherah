/*
 * Training sessions. Every frequency here comes from the uploaded files:
 *  - Beat = difference between left and right tones (Manual: 100 Hz + 125 Hz -> 25 Hz;
 *    Army report para 7: left ear 10 Hz below the right).
 *  - Normal waking Beta "30 to 40 CPS" (Army report para 31).
 *  - Theta "4-7 Hertz", the sleep-linked state the tapes aim for (Army report paras 3, 7).
 *  - Body resonance "approximately 7-7.5 cycles per second" / "approximately 7 Hertz"
 *    (Army report paras 9, 32).
 *  - Out-of-body tape Beta signal "around 2877.3 CPS", compared by the author with the
 *    30-40 CPS Beta range, so read as 28.773 Hz (Army report para 31).
 *  - Pink + white noise during relaxation (para 29), sea surf masking (para 7),
 *    rainfall (Lucid Dreaming booklet).
 *  - Music: Wave V, "Music, verbal guidance, or subtle sound effects are combined with
 *    Hemi-Sync signals"; the Manual's "Metamusic". Storm left / stream right is Asher's design.
 *  - Lucid Dreaming: 90-minute sleep cycle, cue about 1 h 26 min in (Lucid Dreaming booklet).
 *
 * Stages are fractions of the session length. Beats glide from `from` to `to`.
 */
window.TRAINING = {
  carrier: 100,   // Hz, left ear. Right ear = carrier + beat. From the Manual's 100 Hz example.
  // Fixed mix, not user-adjustable. Army report ¶7: tones "at a virtually subliminal, marginally audible level".
  levels: { master: 0.85, tones: 0.28, background: 0.75 },
  sources: {
    beta: { hz: 30, ref: 'Army report ¶31: "30 to 40 CPS is considered to be the normal range for Beta"' },
    theta: { hz: '4–7', ref: 'Army report ¶3 & ¶7: "4-7 Hertz", brain moves "from the normal Beta to the Theta level"' },
    resonance: { hz: 7, ref: 'Army report ¶9 & ¶32: body vibrating "at approximately 7-7.5 cycles per second", "resonance at approximately 7 Hertz"' },
    obe: { hz: 28.773, ref: 'Army report ¶31: out-of-body tape "employs Beta signals of around 2877.3 CPS", compared with the 30–40 CPS Beta range' }
  },
  sessions: [
    {
      id: 'intro',
      name: 'Hemi-Sync Introduction',
      level: 'Start here',
      summary: 'Your first time with the tones. You go from normal waking Beta down to Theta while your body relaxes, then come back.',
      source: 'Army report ¶29: first exposure to the Hemi-Sync sounds, then step-by-step relaxation with pink and white noise added.',
      length: 30,
      lengthSource: 'Manual: the exercises run “thirty-to forty-five-minute”; several are named as thirty-minute exercises.',
      background: { music: 0.9, pink: 0.18, white: 0.05, rainL: 0.35, thunderL: 0.5, streamR: 0.4 },
      stages: [
        { at: 0.00, from: 30, to: 30, label: 'Awake (Beta 30 Hz)' },
        { at: 0.10, from: 30, to: 7, label: 'Gliding down to Theta' },
        { at: 0.55, from: 7, to: 7, label: 'Theta, 7 Hz' },
        { at: 0.88, from: 7, to: 30, label: 'Coming back up' }
      ],
      cues: [
        { at: 0.00, text: 'Headphones on. Lie down or sit back and close your eyes. Just listen to the soft hum.' },
        { at: 0.05, text: 'Notice any feeling that comes with the sound: a calm, a buzz, a lightness. Just notice it.' },
        { at: 0.12, text: 'Breathe in slowly. Breathe out slowly. Let your feet relax.' },
        { at: 0.20, text: 'Let the relaxing move up through your legs and hips.' },
        { at: 0.28, text: 'Now your belly, chest and back. Let them go loose.' },
        { at: 0.36, text: 'Your shoulders, arms and hands. Heavy and warm.' },
        { at: 0.44, text: 'Your neck, face and scalp. Soft. Let your whole body rest.' },
        { at: 0.55, text: 'Your body is very still. Stay awake in your mind and just be here.' },
        { at: 0.88, text: 'Time to come back. Slowly start to feel your body again.' },
        { at: 0.95, text: 'Wiggle your fingers and toes. Open your eyes when you are ready.' }
      ]
    },
    {
      id: 'focus10',
      name: 'Focus 10',
      level: 'Mind awake, body asleep',
      summary: 'The main Gateway state. You settle at about 7 Hz, the Theta edge where the report says the body resonates, with sea surf masking the tones.',
      source: 'Army report ¶7 (Beta → Theta), ¶9 and ¶32 (body resonance at about 7 Hz), ¶7 (sea surf used to mask the tones).',
      length: 30,
      lengthSource: 'Manual: the exercises run “thirty-to forty-five-minute”; several are named as thirty-minute exercises.',
      requires: 'intro',
      background: { music: 0.9, surf: 0.35, pink: 0.1, rainL: 0.35, thunderL: 0.5, streamR: 0.4 },
      stages: [
        { at: 0.00, from: 30, to: 30, label: 'Awake (Beta 30 Hz)' },
        { at: 0.06, from: 30, to: 7, label: 'Counting down to Focus 10' },
        { at: 0.35, from: 7, to: 7, label: 'Focus 10, 7 Hz' },
        { at: 0.90, from: 7, to: 30, label: 'Counting back to 1' }
      ],
      cues: [
        { at: 0.00, text: 'Get settled. Picture a strong box with a lid. Put any worries or to-dos inside and close it. They will be there when you are done.' },
        { at: 0.03, text: 'Breathe in deeply. As you breathe out, hum softly. Feel the hum in your head and chest. Do this a few times.' },
        { at: 0.06, text: 'Say to yourself what you want from this session, and that you are more than your physical body.' },
        { at: 0.09, text: 'Now count slowly from 1 to 10 in your head. With each number, relax more.' },
        { at: 0.13, text: '1… 2… 3… your body is getting heavy.' },
        { at: 0.20, text: '4… 5… 6… your body is falling asleep. Your mind stays awake.' },
        { at: 0.27, text: '7… 8… 9…' },
        { at: 0.33, text: '10. Body asleep, mind awake. You are in Focus 10.' },
        { at: 0.45, text: 'Picture a bubble of energy around you. Let it fill up with fresh energy as you breathe in.' },
        { at: 0.60, text: 'Rest here. Notice anything that comes: colours, feelings, pictures. Don’t chase it, just notice.' },
        { at: 0.90, text: 'Start counting back: 10… 9… 8… 7… 6…' },
        { at: 0.95, text: '5… 4… 3… 2… 1. Wide awake, feeling better than before.' }
      ]
    },
    {
      id: 'obe',
      name: 'Out-of-Body Stage',
      level: 'Advanced',
      summary: 'Follows the report’s three conditions: deep body quiet at about 7 Hz, both sides of the brain in sync, then a lift to the 28.77 Hz Beta signal for a sharp, alert mind.',
      source: 'Army report ¶32: (1) body quiet with resonance at about 7 Hz, (2) hemispheres in sync, (3) right hemisphere raised to heightened alertness. ¶31: out-of-body tape uses Beta signals around 28.773 Hz.',
      length: 45,
      lengthSource: 'Manual: the exercises run “thirty-to forty-five-minute”. The advanced session uses the full 45.',
      requires: 'focus10',
      background: { music: 0.9, pink: 0.15, white: 0.04, rainL: 0.35, thunderL: 0.5, streamR: 0.4 },
      stages: [
        { at: 0.00, from: 30, to: 30, label: 'Awake (Beta 30 Hz)' },
        { at: 0.05, from: 30, to: 7, label: 'Into Focus 10' },
        { at: 0.25, from: 7, to: 7, label: 'Condition 1 & 2: 7 Hz, body quiet' },
        { at: 0.55, from: 7, to: 28.773, label: 'Condition 3: lifting to 28.77 Hz' },
        { at: 0.62, from: 28.773, to: 28.773, label: 'Out-of-body signal, 28.77 Hz' },
        { at: 0.90, from: 28.773, to: 30, label: 'Returning' }
      ],
      cues: [
        { at: 0.00, text: 'Put your worries in your box. Breathe in, hum on the out-breath. Say what you want from this session.' },
        { at: 0.05, text: 'Count slowly from 1 to 10. Body asleep, mind awake.' },
        { at: 0.25, text: 'Let your body go completely still, so still you barely feel your heartbeat.' },
        { at: 0.40, text: 'Feel both sides of your head as one, balanced and even.' },
        { at: 0.55, text: 'Now let your mind become sharp and bright while your body stays asleep.' },
        { at: 0.65, text: 'Picture yourself gently rolling out of your body, or floating up like a balloon. No forcing. Just allow it.' },
        { at: 0.78, text: 'Wherever you are, notice. Then gently drift back into your body.' },
        { at: 0.90, text: 'You are back in your body. Count back from 10 to 1.' },
        { at: 0.96, text: 'Feel your hands and feet. Open your eyes, wide awake.' }
      ]
    },
    {
      id: 'lucid',
      name: 'Lucid Dreaming',
      level: 'Use at bedtime',
      summary: 'One 90-minute sleep cycle. You relax into Focus 10, rain sound carries you into Theta sleep, and at about 1 h 26 min a cue reminds you that you are dreaming.',
      source: 'Lucid Dreaming booklet: 90-minute exercises, sound of rainfall, reminder at about 1 hour 26 minutes when dreaming (REM) sleep begins. Army report ¶7: Theta is linked to sleep.',
      length: 90,
      lengthSource: 'Lucid Dreaming booklet: each exercise is one 90-minute sleep cycle.',
      requires: 'focus10',
      background: { music: { vol: 0.8, bar: 20, bright: 900, bellGap: 6 }, rain: 0.3, rainL: 0.3, thunderL: 0.35, streamR: 0.35 },
      stages: [
        { at: 0.00, from: 30, to: 30, label: 'Awake (Beta 30 Hz)' },
        { at: 0.03, from: 30, to: 7, label: 'Into Focus 10' },
        { at: 0.15, from: 7, to: 4, label: 'Drifting into Theta sleep' },
        { at: 0.30, from: 4, to: 4, label: 'Theta, 4 Hz' }
      ],
      cues: [
        { sec: 0, text: 'Lie down ready to sleep, headphones on. Decide what you want to dream about.' },
        { sec: 90, text: 'Count slowly from 1 to 10. Body asleep, mind awake.' },
        { sec: 300, text: 'Picture your dream scene. Walk into it. Feel it. Then let yourself drift with the rain.' },
        { sec: 5160, text: 'You are dreaming now.' },
        { sec: 5340, text: 'Wake up fully now. Write your dream down right away.' }
      ]
    },
    {
      id: 'focus12', name: 'Focus 12', level: 'Expanded awareness', locked: true,
      summary: 'None of the 12 files gives a frequency for Focus 12, so there’s no session for it yet.'
    },
    {
      id: 'focus15', name: 'Focus 15', level: 'No time', locked: true,
      summary: 'None of the 12 files gives a frequency for Focus 15, so there’s no session for it yet.'
    },
    {
      id: 'focus21', name: 'Focus 21', level: 'The bridge', locked: true,
      summary: 'None of the 12 files gives a frequency for Focus 21, so there’s no session for it yet.'
    }
  ]
};
