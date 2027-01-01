# Listening

How the app hears the guitar, and why its thresholds are what they are. The code is in
`web/audio/`.

## Notes

`web/audio/note-tracker.ts`

Turns a stream of short audio chunks into notes. A note starts with a pick: the sound suddenly
gets louder, or brighter when the last note is still ringing. It is reported once its pitch has
held still, so the noisy attack and the end of the previous note don't count. Each pick reports
at most one note. Hammer-ons and pull-offs have no pick, so a clear change of pitch while the
string is still loud counts as a new note too.

Other strings may ring on through a pick, often louder than the new note. How they would have
carried on is predicted from the sound just before the pick and taken away, so the pitch found is
that of whatever the pick added.

- `pickedAt`: Sample positions on the audio clock: when the string was picked, and when we were sure.
- `LiveSound`: What is sounding right now, for the live display. `note` is null in silence or noise.
- `audible`: Whether it stands above the background noise.
- `LOWEST_HZ`: Just under drop D. Strings ringing together can look like one far lower note.
- `PICK_JUMP_DB`: A pick is a jump of this much over the quietest of the last few chunks.
- `PICK_CLICK_DB`: The same for treble alone. Higher, because fingers sliding on strings are bright too.
- `STEADY_FRAMES`: Frames in a row that must agree, within this many cents of each other.
- `SOFT_GIVE_UP_SECONDS`: Sooner after a soft pick, as more of those are mistakes.
- `CHANGE_CENTS`: A new note without a pick must differ by this much, more than a bend's first moments.
- `CHANGE_DROP_DB`: And be this close to the last note's loudness, or it's another string ringing on.
- `OVERTONES`: Overtones of a fading string, which can be taken for it: an octave, a twelfth, two octaves.
- `BEFORE_SIZE`: How much sound before a pick to learn the ringing from, and the least that is any use.
- `TWICE_SECONDS`: A pick noticed again within this time is still the same one.
- `ORDER`: How many samples back the prediction looks.
- `PICK_MARGIN`: A pick can begin a little before the chunk it is noticed in.
- `NEW_DB`: Something new must be at least this loud against the ringing, or it's an error in predicting.
- `AGAIN_DB`: The same for a note that was ringing already, as most errors sound like one of those.
- `RINGS_ON`: Strings ring on if at least this much of the predicted sound is there after the pick.
- `FLOOR_DB`: The quietest a pick can be, and how far it must stand above the background noise.
- `history`: The sound up to now, long enough to learn what is ringing.
- `soft`: Whether the last pick was a soft one, which can only bring a note that isn't ringing yet.
- `expected`: What the ringing would be over the same stretch as the window.
- `ringingNotes`: Notes from earlier picks that rang on through the last one.
- `push`: Adds the next chunk. `at` is the position of its first sample on the audio clock.
- `startNote`: Waits for the note of a pick that began up to `margin` samples before `at`.
- `waiting`: One pick can be noticed twice. The sound before the second is then the new note itself.
- `learnRinging`: What was ringing `margin` samples before `at`, carried on up to there. Null if it was quiet.
- `trebleDb`: The loudness of the change from sample to sample, which favours the click of a pick.
- `followNoise`: The background level: drops at once, rises slowly, and ignores anything as loud as a note.
- Until the window holds only the new note, the pitch is a blend with what came before.
- `withoutRinging`: The pitch of what the pick added, and whether the strings from before it still ring.
- `ringsOn`: A string that was stopped or played again is no longer there to take away.
- `isRinging`: Whether a pitch is a note played before or, after a soft pick, an overtone of one.
- `noticeChange`: A note that began without a pick: the pitch moved and stayed there, still loud.
- `several`: With several strings ringing, the pitch moves between them without anything being played.
- `jump`: How far a value stands above the quietest of the last few, which it then joins.

## Ringing strings

`web/audio/ringing.ts`

Predicts how strings that are already ringing carry on, so they can be taken out of the sound
after the next pick. A ringing string repeats almost exactly, so each sample is close to a fixed
mix of the ones before it (linear prediction). Burg's method finds that mix, and never one that
grows without end.

- `recent`: The latest samples, newest last: first the real ones, then the predicted ones.
- `next`: The next stretch of the ringing, following on from the last.
- `burg`: How much of each earlier sample, nearest first, best predicts the next one.
- `takeAway`: Takes one sound out of another, as much of it as is there: a share of 0 to 1.

## Soft picks

`web/audio/soft-pick.ts`

Notices soft picks under strings that are ringing already. They make the sound no louder or
brighter, but it stops going the way the ringing would have. Soft picks swell up from the low
end, so this works at a quarter of the sample rate, which makes it cheap enough to do all the time.

- `JOIN_DB`: Something joins the ringing if it stands this high against it for a few chunks in a row.
- `REFIT`: Chunks before the prediction is made afresh, as it drifts.
- `notice`: Adds the next chunk. `since` is how many samples ago the last pick was, or 0 to not look.
- `predict`: Makes sure there is a prediction, if there has been enough sound since the last pick.

## Tuning

`web/audio/fine-pitch.ts`

Measures pitch closely enough to tune by. Stiff strings have sharp overtones, which pull the
usual detector sharp, so this finds the note first and then times its lowest partial alone.

- `MAX_CORRECTION_CENTS`: If the two methods differ by more than this, the lowest partial is too weak to trust.
- `read`: The pitch of the last eighth of a second in Hz, or null if there is no clear note.
- `lowestPartial`: How far the partial's phase moves between two overlapping stretches gives its frequency.

## Delay

`web/audio/delay.ts`

Measures how long sound takes to leave the browser and come back. A short rising sweep is
played and then looked for in the recording; a sweep has one sharp match, unlike a beep.

- `findSweep`: Where the sweep starts in a recording, or null when nothing matches it well.

## Plucked strings the app plays

`web/audio/pluck.ts`

Makes the sound of a plucked string, for phrases the app plays. A burst of noise goes round a
loop one cycle long and loses a little treble each time (the Karplus-Strong method).

- `period`: The averaging below delays by part of a sample, so the loop is that much shorter.
- `keep`: Low notes lose too little on each trip round to fade as a string does, so help them along.
- `shape`: Sets the volume, and fades the end so it doesn't click.
- `seeded`: The same noise every time, so a note always sounds the same.
