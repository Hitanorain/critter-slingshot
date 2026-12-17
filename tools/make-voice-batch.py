#!/usr/bin/env python3
"""
Batched Google Gemini 3.8 Flash TTS generator + precision RMS silence splitter
for 《星果弹射团 · Critter Slingshot》.

Voice:
- Chinese: `voice_z9z7f74wfxnd` (风格 C · 温柔治愈绘本姐姐)
- Groups same-mood lines into 5 batched API requests separated by `<long pause> <long pause>`
  to conserve RPD quota, splits each returned 24 kHz WAV at the exact (N - 1) longest
  silence valleys, and encodes compact 24 kHz 64 kbps mono MP3s into `assets/voice/<key>.mp3`.
- Reads API key from GEMINI_API_KEY env var or `~/.secrets/gemini-key.txt` (never prints or commits key).
"""
import argparse
import array
import base64
import io
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE_DIR = os.path.join(ROOT, "assets", "voice")
BATCH_CACHE_DIR = os.path.join(ROOT, "tools", "_tts_batches")

API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
DEFAULT_MODEL = "gemini-3.8-flash-tts"
VOICE_ZH = "voice_z9z7f74wfxnd"

STYLE_GUIDE = (
    "温柔耐心、咬字舒缓圆润、亲切充满笑意的早教绘本姐姐语气，"
    "用简单好懂的方式给五岁小朋友讲每一关的玩法提示，每读完一条完整提示后请停顿较长时间。"
)
STYLE_CRITTER = (
    "温柔活泼、咬字清晰圆润、像绘本姐姐一样亲切地给五岁小朋友介绍小动物的有趣技能，"
    "每读完一条完整介绍后请停顿较长时间。"
)
STYLE_CHEER = (
    "温柔开心、充满鼓励与笑意的绘本姐姐语气，欢快地鼓励和夸奖五岁小朋友，"
    "每读完一条完整话语后请停顿较长时间。"
)

BATCH_GROUPS = [
    ("levels_ch1", STYLE_GUIDE, ["level_1", "level_2", "level_3", "level_4"]),
    ("levels_ch2", STYLE_GUIDE, ["level_5", "level_6", "level_7", "level_8"]),
    ("levels_ch3", STYLE_GUIDE, ["level_9", "level_10", "level_11", "level_12"]),
    (
        "critter_tips",
        STYLE_CRITTER,
        [
            "critter_squirrel",
            "critter_frog",
            "critter_bear",
            "critter_hummingbird",
            "critter_hedgehog",
        ],
    ),
    (
        "cheers_and_cues",
        STYLE_CHEER,
        ["last_one", "retry_encourage", "reinforce_go", "win_0", "win_1", "win_2"],
    ),
]


def load_api_key(key_file: str) -> str:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key
    with open(key_file, "r", encoding="utf-8") as f:
        for line in f:
            s = line.strip()
            if s:
                return s
    raise RuntimeError(f"Empty key file: {key_file}")


def load_voice_lines() -> dict:
    src = os.path.join(ROOT, "src", "voice-lines.js")
    with open(src, "r", encoding="utf-8") as f:
        content = f.read()
    lines = {}
    for m in re.finditer(r"^\s*([a-z0-9_]+)\s*:\s*'([^']+)'\s*,?", content, re.M):
        lines[m.group(1)] = m.group(2)
    if not lines:
        raise RuntimeError("No voice lines parsed from src/voice-lines.js")
    return lines


def synthesize_batch_wav(api_key: str, model: str, voice: str, items: list, style: str) -> bytes:
    transcript = "\n\n<long pause> <long pause>\n\n".join(text for _, text in items)
    payload = {
        "model": model,
        "input": [{
            "type": "user_input",
            "content": [{
                "type": "text",
                "text": transcript,
                "annotations": [{
                    "type": "speech_metadata",
                    "style": style,
                }],
            }],
        }],
        "response_format": {"type": "audio"},
        "generation_config": {
            "speech_config": [{"voice": voice}],
        },
    }
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "x-goog-api-key": api_key,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    for step in data.get("steps", []):
        for part in step.get("content", []):
            if part.get("type") == "audio" and part.get("data"):
                return base64.b64decode(part["data"])
    if data.get("output_audio", {}).get("data"):
        return base64.b64decode(data["output_audio"]["data"])
    raise RuntimeError(f"No audio data in Gemini TTS response: {list(data.keys())}")


def split_wav_into_n_segments(wav_bytes: bytes, n_items: int, min_seg_s: float = 1.6):
    """
    Precision RMS energy valley splitter on 16-bit PCM WAV.
    Finds the exact (n_items - 1) longest quiet gaps strictly inside the active speech span
    where each resulting utterance segment is >= min_seg_s seconds.
    """
    with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
        sr = wf.getframerate()
        nch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())

    if sw != 2:
        raise RuntimeError(f"Expected 16-bit PCM WAV, got sampwidth={sw}")

    samples = array.array("h")
    samples.frombytes(raw)
    if nch > 1:
        samples = samples[::nch]

    total_samples = len(samples)
    total_dur = total_samples / sr
    if n_items == 1:
        return [(0.0, total_dur)], total_dur, []

    frame_ms = 10
    frame_len = int(sr * frame_ms / 1000)
    n_frames = total_samples // frame_len

    rms = []
    peak_rms = 1.0
    for i in range(n_frames):
        chunk = samples[i * frame_len : (i + 1) * frame_len]
        s2 = 0.0
        for v in chunk:
            s2 += v * v
        val = math.sqrt(s2 / frame_len)
        rms.append(val)
        if val > peak_rms:
            peak_rms = val

    thresh = max(180.0, peak_rms * 0.025)
    is_silent = [r < thresh for r in rms]

    speech_frames = [i for i, sil in enumerate(is_silent) if not sil]
    if not speech_frames:
        raise RuntimeError("Audio is completely silent!")
    first_speech = speech_frames[0]
    last_speech = speech_frames[-1]

    gaps = []
    i = first_speech
    while i <= last_speech:
        if is_silent[i]:
            j = i
            while j <= last_speech and is_silent[j]:
                j += 1
            dur_s = (j - i) * frame_ms / 1000.0
            gaps.append((dur_s, i, j))
            i = j
        else:
            i += 1

    gaps_sorted = sorted(gaps, key=lambda g: g[0], reverse=True)
    chosen = []
    for g in gaps_sorted:
        if len(chosen) == n_items - 1:
            break
        if g[0] < 0.35:
            break
        trial = sorted(chosen + [g], key=lambda x: x[1])
        ok = True
        prev_start = first_speech
        for _, gs, ge in trial:
            if (gs - prev_start) * frame_ms / 1000.0 < min_seg_s:
                ok = False
                break
            prev_start = ge
        if ok and (last_speech - prev_start) * frame_ms / 1000.0 < min_seg_s:
            ok = False
        if ok:
            chosen.append(g)

    if len(chosen) != n_items - 1:
        top_info = [(round(g[0], 2), round(g[1] * 0.01, 2)) for g in gaps_sorted[:14]]
        raise RuntimeError(
            f"Expected {n_items - 1} silence gaps, found {len(chosen)}. "
            f"Top gaps (dur_s, at_s): {top_info}"
        )

    chosen.sort(key=lambda g: g[1])
    pad_s = 0.10
    segments = []
    seg_start_f = first_speech
    for _, gs, ge in chosen:
        s0 = max(0.0, seg_start_f * frame_ms / 1000.0 - pad_s)
        s1 = min(total_dur, gs * frame_ms / 1000.0 + pad_s)
        segments.append((s0, s1))
        seg_start_f = ge
    s0 = max(0.0, seg_start_f * frame_ms / 1000.0 - pad_s)
    s1 = min(total_dur, (last_speech + 1) * frame_ms / 1000.0 + pad_s)
    segments.append((s0, s1))

    gap_durs = [round(g[0], 2) for g in chosen]
    return segments, total_dur, gap_durs


def extract_segment_mp3(wav_path: str, start_s: float, end_s: float, out_mp3: str) -> None:
    dur = max(0.2, end_s - start_s)
    fade_out_start = max(0.0, dur - 0.03)
    af = f"afade=t=in:st=0:d=0.015,afade=t=out:st={fade_out_start:.3f}:d=0.03"
    tmp_path = out_mp3 + ".tmp.mp3"
    proc = subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-ss", f"{start_s:.3f}", "-t", f"{dur:.3f}",
            "-i", wav_path,
            "-af", af,
            "-codec:a", "libmp3lame", "-b:a", "64k", "-ar", "24000", "-ac", "1",
            tmp_path,
        ],
        capture_output=True,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg slice failed: {proc.stderr.decode('utf-8', errors='replace')}")
    os.replace(tmp_path, out_mp3)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--key-file", default=os.path.join(os.path.expanduser("~"), ".secrets", "gemini-key.txt"))
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--voice", default=VOICE_ZH)
    ap.add_argument("--delay", type=float, default=6.8)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args()

    os.makedirs(VOICE_DIR, exist_ok=True)
    os.makedirs(BATCH_CACHE_DIR, exist_ok=True)
    api_key = load_api_key(args.key_file)
    lines = load_voice_lines()

    api_calls = 0
    total_clips = 0
    failed = []

    for batch_id, style, keys in BATCH_GROUPS:
        if args.only and batch_id not in args.only:
            continue
        items = [(k, lines[k]) for k in keys]

        all_exist = all(os.path.exists(os.path.join(VOICE_DIR, f"{k}.mp3")) for k in keys)
        if all_exist and not args.force:
            print(f"[skip] {batch_id}: all {len(items)} clips already exist", flush=True)
            total_clips += len(items)
            continue

        wav_path = os.path.join(BATCH_CACHE_DIR, f"{batch_id}.wav")
        wav_bytes = None
        if os.path.exists(wav_path) and not args.force:
            with open(wav_path, "rb") as f:
                wav_bytes = f.read()
            print(f"[cache] {batch_id}: loaded cached WAV ({len(wav_bytes)} B)", flush=True)
        else:
            if api_calls > 0:
                print(f"  ...waiting {args.delay:.1f}s for RPM pacing...", flush=True)
                time.sleep(args.delay)
            for attempt in range(1, 5):
                try:
                    print(f"[api #{api_calls + 1}] {batch_id} (voice={args.voice}, {len(items)} items)...", flush=True)
                    wav_bytes = synthesize_batch_wav(api_key, args.model, args.voice, items, style)
                    api_calls += 1
                    with open(wav_path, "wb") as f:
                        f.write(wav_bytes)
                    break
                except urllib.error.HTTPError as e:
                    body = e.read().decode("utf-8", errors="replace")[:300]
                    if e.code == 429:
                        wait_s = min(65, 15 * attempt)
                        print(f"  [429] rate limit on {batch_id}, waiting {wait_s}s: {body}", flush=True)
                        time.sleep(wait_s)
                        continue
                    print(f"  [http {e.code}] {batch_id}: {body}", flush=True)
                    break
                except Exception as e:
                    print(f"  [err] {batch_id} attempt {attempt}: {e}", flush=True)
                    time.sleep(5 * attempt)

        if not wav_bytes:
            failed.append(batch_id)
            continue

        try:
            segments, total_dur, gap_durs = split_wav_into_n_segments(wav_bytes, len(items))
            print(f"  [split] {batch_id}: total={total_dur:.2f}s, {len(items)} clips, gaps={gap_durs}", flush=True)
            for (clip_key, text), (s0, s1) in zip(items, segments):
                out_mp3 = os.path.join(VOICE_DIR, f"{clip_key}.mp3")
                extract_segment_mp3(wav_path, s0, s1, out_mp3)
                print(
                    f"    -> {clip_key}.mp3  [{s0:.2f}s - {s1:.2f}s = {s1 - s0:.2f}s]  \"{text}\"",
                    flush=True,
                )
                total_clips += 1
        except Exception as e:
            print(f"  [split-err] {batch_id}: {e}", flush=True)
            failed.append(batch_id)

    print(f"\nDone! API calls={api_calls}, clips={total_clips}, failed={failed}", flush=True)
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
