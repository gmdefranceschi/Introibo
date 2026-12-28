"""Makes the recordings with Kokoro (Apache 2.0), voice im_nicola.
  python3 tools/audio/make.py <folder of kokoro-multi-lang-v1_0> todo.json [worker] [workers]
Model: https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models   Needs: onnxruntime numpy soundfile ffmpeg"""
import json, os, re, subprocess, sys
import numpy as np, onnxruntime as ort
D, todo = sys.argv[1], json.load(open(sys.argv[2])); me, of = (int(x) for x in (sys.argv[3:5] or (0, 1)))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../audio"); os.makedirs(OUT, exist_ok=True)
o = ort.SessionOptions(); o.intra_op_num_threads = 1
S = ort.InferenceSession(f"{D}/model.onnx", o); SR = 24000; SHORT = 26
TOK = {}
for l in open(f"{D}/tokens.txt", encoding="utf8"):
    c, n = l.rstrip("\n").rsplit(" ", 1); TOK[c or " "] = int(n)
names = S.get_modelmeta().custom_metadata_map["speaker_names"].split(",")
VOICE = np.fromfile(f"{D}/voices.bin", dtype=np.float32).reshape(len(names), 510, 1, 256)[names.index("im_nicola")]
def say(s, lead=""):
    """The sound of s. With a lead-in, that is said first and then cut off, using the length the model gives each sign."""
    ids, before = [TOK[c] for c in lead + s if c in TOK], len([c for c in lead if c in TOK])
    a, lengths = (x.ravel() for x in S.run(None, {"tokens": np.array([[0, *ids, 0]], dtype=np.int64), "style": VOICE[min(len(ids), 509)], "speed": np.array([0.8], dtype=np.float32)})[:2])
    if lead:
        at = int(lengths[: 1 + before].sum() * len(a) / lengths.sum())
        back = np.abs(a[at - 2880: at - 360]); quiet = np.convolve(back, np.ones(240) / 240, "same") # the quietest spot just before the first sound
        a = a[at - 2880 + int(quiet[120:-120].argmin()) + 120:].copy(); a[:240] *= np.linspace(0, 1, 240)
    loud = np.flatnonzero(np.abs(a) > 0.01)
    return a[max(0, loud[0] - 1200): loud[-1] + 2400] if len(loud) else a
def pieces(s, most=220):
    """Whole sentences where possible, never cut inside a phrase."""
    out = [""]
    for p in re.findall(r"[^,;:.!?]+[,;:.!?\s]*", s):
        end = out[-1].rstrip()[-1:]
        if out[-1] and (len(out[-1]) + len(p) > most or (end in ".!?" and len(out[-1]) > 60) or (end in ":;" and len(out[-1]) > 120)): out.append("")
        out[-1] += p
    out = [p.strip() for p in out if p.strip()]
    if len(out) > 1 and len(out[-1]) < SHORT: out[-2:] = [" ".join(out[-2:])] # a last "Amen." stays with its sentence
    return out
LEAD = "et in sˈɛkula sekulˈɔrum. " # a very short line said alone is slurred (Amen), so it follows this
for n, t in enumerate(todo):
    if n % of != me: continue
    path = f"{OUT}/{t['name']}.mp3"
    if os.path.exists(path): continue
    bad = {c for c in t["ipa"] if c not in TOK}
    if bad: print("no sign for", bad, t["la"][:60], flush=True)
    parts = []
    for p in pieces(t["ipa"]): parts += [say(p, LEAD if len(p) < SHORT else ""), np.zeros(int(SR * (0.38 if p[-1] in ".!?" else 0.22)), np.float32)]
    a = np.concatenate([np.zeros(1200, np.float32), *parts[:-1], np.zeros(3600, np.float32)])
    frames = a[: len(a) // 480 * 480].reshape(-1, 480); rms = np.sqrt((frames ** 2).mean(1)); level = np.sqrt((rms[rms > 0.01] ** 2).mean())
    a = np.clip(a * min(0.12 / level, 0.95 / np.abs(a).max()), -1, 1)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "40k", "-f", "mp3", path + ".part"], input=a.astype(np.float32).tobytes(), check=True)
    os.replace(path + ".part", path)
