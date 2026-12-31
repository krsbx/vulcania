# @vulcania/audio

Push-model audio playback for [vulcania](https://github.com/krsbx/vulcania) over `SDL_AudioStream`.

JavaScript pushes PCM frames into SDL's audio stream and SDL drains them in C — zero native callbacks across the FFI boundary.

## Install

```bash
bun add @vulcania/audio
# or
npm install @vulcania/audio
```

## Exports

- `AudioPlayer`, `AudioPlayerOptions`, `StreamStats` — playback device and stream management
- `parseWav`, `WavChunkReader`, `streamWav`, `WavData` — WAV file parsing and streaming
- `generateTone`, `GenerateToneOptions` — procedural PCM tone generation
- `readAudioSpec`, `writeAudioSpec`, `bytesPerFrame` — `SDL_AudioSpec` buffer helpers
- `AudioFormat`, `WavChunkKind`, `WavPhase`, and default audio constants

### Async Worker Helpers

Offload WAV parsing, PCM generation, and `SDL3_mixer` file decoding to a background worker thread:

- `parseWavAsync(data)` — parse WAV bytes off-thread with zero-copy PCM transfer
- `generateToneAsync(options)` — generate a sine tone PCM buffer off-thread with zero-copy transfer
- `loadMixAudioAsync(mixerHandle, path, predecode?)` — decode an audio file off-thread via `SDL3_mixer` (`MIX_LoadAudio`; caller frees with `mixer.MIX_DestroyAudio`)
- `terminateAudioWorker()` — terminate the background audio worker if running
- Enum & types: `AudioWorkerOp`, `MixAudioHandle`, `MixerHandle`, `AudioWorkerRequest`, `AudioWorkerResponse`

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native library (plus SDL3_mixer when using `loadMixAudioAsync`)

## Documentation

See [docs/AUDIO.md](https://github.com/krsbx/vulcania/blob/main/docs/AUDIO.md) in the vulcania repository.

## License

MIT
