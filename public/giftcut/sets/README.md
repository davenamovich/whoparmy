# giftcut set clips

Muted room clips for the retro infomercial cut (`/giftcut`, `/infomercial`, MCP `create_infomercial`), served at
`/giftcut/sets/<name>.mp4`. Each shows a 1980s room with a TV whose screen is black; the page lays a meme over
the screen. Code and screen boxes: `SET_CLIPS` in `bot/src/lib/demo-pack/giftcut-reel.ts`.

- `tv_living_room.mp4`: over the shoulder of a family on a sofa, console TV. Screen box 38, 32, 31.5, 27.4 (x, y, w, h in % of the frame).
- `tv_kitchen_counter.mp4`: portable TV on a kitchen counter. Screen box 20.5, 39.5, 48.3, 50.3.

Spec: H.264, yuv420p, no audio, 640x480 (4:3), about 4 s, at most 1.5 MB, `+faststart`, locked-off camera,
nothing crossing the screen, original characters, no text, no logos. A missing or slow clip shows a drawn console TV.

Source: `.agents/skills/retro-infomercial-video/library/clips/` (rendered free on local ComfyUI with a solid
green screen). Keyed to black with the clip's own average green (sample it; `0x04f50d` living room, `0x51f766`
kitchen):

```
ffmpeg -nostdin -i tv_living_room.mp4 -filter_complex "[0:v]scale=640:480:force_original_aspect_ratio=increase,crop=640:480,setsar=1,split=2[a][b];[a]drawbox=c=black:t=fill[c];[b]chromakey=0x04f50d:0.20:0.08,despill=type=green[fg];[c][fg]overlay=shortest=1,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 26 -movflags +faststart public/giftcut/sets/tv_living_room.mp4
```

A wider key (similarity 0.28) wipes the room: the screen lights everything green. Adding a room: render it in
the library, key it this way, measure the black box, add it to `GIFTCUT_SURFACES` and `SET_CLIPS`, and look at
the page at `?t=<ms>`.
