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

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native library

## Documentation

See [docs/AUDIO.md](https://github.com/krsbx/vulcania/blob/main/docs/AUDIO.md) in the vulcania repository.

## License

MIT
