"""
High-speed parallel batch remover for ALL 'Himalayan Solution' watermarks
(including edge-flush 414x414 watermarks at x=0/y=h-1, stretched aspect ratios,
top/center/right placements, and high-res bottom-left watermarks) AND uniform
studio backgrounds across public/shop/hs/.

Usage:
  python scripts/clean-shop-images.py
  python scripts/clean-shop-images.py --preview <out_dir> <file1> <file2> ...
"""

import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HS_DIR = ROOT / "public" / "shop" / "hs"
TEMPLATES_V2_NPZ = ROOT / "data" / "himalayan-wm-templates-v2.npz"
LEGACY_NPZ = ROOT / "data" / "himalayan-wm-template.npz"

_TEMPLATES = None  # list of (float_tmpl, bin_mask, aspect)


def ensure_templates_v2():
    if TEMPLATES_V2_NPZ.exists():
        return
    if not LEGACY_NPZ.exists():
        raise FileNotFoundError(f"Missing watermark template file {TEMPLATES_V2_NPZ}")
    d = np.load(LEGACY_NPZ)
    t1_float = d["wm_tmpl_float"]
    t1_bin = d["wm_mask_bin"]
    ys, xs = np.where(t1_bin > 40)
    t1_float = t1_float[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    t1_bin = t1_bin[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    np.savez_compressed(
        TEMPLATES_V2_NPZ,
        t1_float=t1_float,
        t1_bin=t1_bin,
        t2_float=t1_float,
        t2_bin=t1_bin,
    )


def _init_worker(npz_path: str):
    global _TEMPLATES
    cv2.setNumThreads(1)
    d = np.load(npz_path)
    t1f, t1b = d["t1_float"], d["t1_bin"]
    t2f, t2b = d["t2_float"], d["t2_bin"]
    _TEMPLATES = [
        (t1f, t1b, t1f.shape[0] / t1f.shape[1]),
        (t2f, t2b, t2f.shape[0] / t2f.shape[1]),
    ]


def fast_local_bg_gray(gray: np.ndarray) -> np.ndarray:
    h, w = gray.shape
    sc = min(1.0, 240.0 / max(h, w))
    if sc < 1.0:
        sh, sw = max(32, int(round(h * sc))), max(32, int(round(w * sc)))
        small = cv2.resize(gray, (sw, sh), interpolation=cv2.INTER_AREA)
    else:
        small = gray
        sh, sw = h, w
    k = max(11, (min(sh, sw) // 14) | 1)
    closed = cv2.morphologyEx(small, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    return cv2.resize(closed, (w, h), interpolation=cv2.INTER_LINEAR) if sc < 1.0 else closed


def fast_local_bg_rgb(rgb: np.ndarray) -> np.ndarray:
    h, w, _ = rgb.shape
    sc = min(1.0, 180.0 / max(h, w))
    if sc < 1.0:
        sh, sw = max(24, int(round(h * sc))), max(24, int(round(w * sc)))
        small = cv2.resize(rgb, (sw, sh), interpolation=cv2.INTER_AREA)
    else:
        small = rgb
        sh, sw = h, w
    k = max(11, (min(sh, sw) // 10) | 1)
    closed = cv2.morphologyEx(small, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    return cv2.resize(closed, (w, h), interpolation=cv2.INTER_LINEAR) if sc < 1.0 else closed


def _verify_and_clip_hit(rgb: np.ndarray, ux: int, uy: int, tw: int, th: int, mb: np.ndarray, score: float):
    h, w, _ = rgb.shape
    ix0 = max(0, ux)
    iy0 = max(0, uy)
    ix1 = min(w, ux + tw)
    iy1 = min(h, uy + th)
    if ix1 - ix0 < 16 or iy1 - iy0 < 6:
        return None
    patch = rgb[iy0:iy1, ix0:ix1]
    m_full = cv2.resize(mb, (tw, th), interpolation=cv2.INTER_LINEAR)
    m_crop = m_full[(iy0 - uy) : (iy1 - uy), (ix0 - ux) : (ix1 - ux)]
    fg_bool = m_crop > 80
    if not np.any(fg_bool):
        return None
    fg_pixels = patch[fg_bool].astype(np.float32)
    red_frac = float(np.mean((fg_pixels[:, 0] - fg_pixels[:, 2]) > 15))
    cyan_frac = float(np.mean((fg_pixels[:, 2] - fg_pixels[:, 0]) > 45))
    dark_frac = float(np.mean(np.min(fg_pixels, axis=1) < 158))
    if dark_frac > 0.45 and cyan_frac < 0.35 and (red_frac > 0.022 or score >= 0.56):
        return (ix0, iy0, ix1 - ix0, iy1 - iy0, m_crop)
    return None


def detect_watermark(rgb: np.ndarray):
    h, w, _ = rgb.shape
    if h < 40 or w < 40:
        return None

    PAD = 16
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    # Pad with white (255) BEFORE MORPH_CLOSE so watermarks flush against x=0 or y=h-1 stay razor-sharp!
    gray_pad = cv2.copyMakeBorder(gray, PAD, PAD, PAD, PAD, cv2.BORDER_CONSTANT, value=255.0)
    local_bg_pad = fast_local_bg_gray(gray_pad)
    stroke_pad = np.clip((local_bg_pad - gray_pad - 11.0) / 120.0, 0.0, 1.0).astype(np.float32)

    hp, wp = stroke_pad.shape
    yy_f, xx_f = np.ogrid[:hp, :wp]
    stroke_pad_safe = stroke_pad + (((yy_f + xx_f) & 1).astype(np.float32) - 0.5) * 1e-3

    # FAST PATH A: Edge-flush 414x414 bottom-left watermark (T2 at rel_w ~ 0.287, or 0.403)
    t2f, t2b, asp2 = _TEMPLATES[1]
    ry0_bl = max(0, int(h * 0.72))
    rx1_bl = min(wp, PAD + int(w * 0.56))
    roi_bl = stroke_pad_safe[ry0_bl:hp, 0:rx1_bl]
    for fast_rel in (0.287, 0.354, 0.403):
        for (tf_fast, tb_fast, asp_fast) in ((t2f, t2b, asp2), _TEMPLATES[0]):
            tw_f = int(round(w * fast_rel))
            th_f = int(round(tw_f * asp_fast))
            if 18 <= tw_f < roi_bl.shape[1] - 1 and 6 <= th_f < roi_bl.shape[0] - 1:
                t_res = cv2.resize(tf_fast, (tw_f, th_f), interpolation=cv2.INTER_LINEAR)
                res = cv2.matchTemplate(roi_bl, t_res, cv2.TM_CCOEFF_NORMED)
                _, mv, _, ml = cv2.minMaxLoc(res)
                if mv >= 0.70:
                    ux = ml[0] - PAD
                    uy = (ry0_bl + ml[1]) - PAD
                    hit = _verify_and_clip_hit(rgb, ux, uy, tw_f, th_f, tb_fast, mv)
                    if hit is not None:
                        return hit

    # FULL PADDED MULTI-SCALE & MULTI-ASPECT SEARCH across entire image
    work_scale = min(1.0, 320.0 / max(w, h))
    sw = max(64, int(round(wp * work_scale)))
    sh = max(64, int(round(hp * work_scale)))
    small_sig = (
        cv2.resize(stroke_pad, (sw, sh), interpolation=cv2.INTER_AREA)
        if work_scale < 1.0
        else stroke_pad.copy()
    )
    yy, xx = np.ogrid[:sh, :sw]
    small_sig = small_sig + (((yy + xx) & 1).astype(np.float32) - 0.5) * 1e-3

    t_master, _, asp_master = _TEMPLATES[0]
    best_score = -1.0
    best_cfg = None

    for rel_w in np.linspace(0.11, 0.74, 22):
        tw = int(round((w * work_scale) * rel_w))
        if tw < 16 or tw >= sw - 2:
            continue
        for asp_mult in (0.84, 1.0, 1.16, 1.32, 1.48):
            th = int(round(tw * asp_master * asp_mult))
            if th < 6 or th >= sh - 2:
                continue
            t_res = cv2.resize(t_master, (tw, th), interpolation=cv2.INTER_AREA)
            res = cv2.matchTemplate(small_sig, t_res, cv2.TM_CCOEFF_NORMED)
            _, mv, _, ml = cv2.minMaxLoc(res)
            if mv > best_score:
                best_score = mv
                best_cfg = (rel_w, asp_mult, ml[0] / sw, ml[1] / sh)

    if best_score < 0.40 or best_cfg is None:
        return None

    rel_w0, asp0, px_rel, py_rel = best_cfg
    fine_best = -1.0
    fine_box = None

    for rel_w in np.linspace(max(0.09, rel_w0 - 0.03), min(0.78, rel_w0 + 0.03), 5):
        tw = int(round(w * rel_w))
        if tw < 20 or tw >= wp:
            continue
        for asp_mult in (asp0 * 0.93, asp0, asp0 * 1.07):
            th = int(round(tw * asp_master * asp_mult))
            if th < 7 or th >= hp:
                continue
            cx = int(round(px_rel * wp))
            cy = int(round(py_rel * hp))
            pad_x = max(20, tw // 4)
            pad_y = max(20, th // 2)
            rx0 = max(0, cx - pad_x)
            ry0 = max(0, cy - pad_y)
            rx1 = min(wp, cx + tw + pad_x)
            ry1 = min(hp, cy + th + pad_y)
            roi_sig = stroke_pad_safe[ry0:ry1, rx0:rx1]
            if roi_sig.shape[0] < th or roi_sig.shape[1] < tw:
                continue
            for (tf, mb, _) in _TEMPLATES:
                t_full = cv2.resize(tf, (tw, th), interpolation=cv2.INTER_LINEAR)
                res = cv2.matchTemplate(roi_sig, t_full, cv2.TM_CCOEFF_NORMED)
                _, mv, _, ml = cv2.minMaxLoc(res)
                if mv > fine_best:
                    fine_best = mv
                    ux = (rx0 + ml[0]) - PAD
                    uy = (ry0 + ml[1]) - PAD
                    fine_box = (ux, uy, tw, th, mb)

    if fine_best >= 0.45 and fine_box is not None:
        ux, uy, tw, th, mb = fine_box
        return _verify_and_clip_hit(rgb, ux, uy, tw, th, mb, fine_best)

    return None


def erase_watermark_box(work: np.ndarray, alpha: np.ndarray | None, x: int, y: int, tw: int, th: int, glyph_crop: np.ndarray):
    h, w, _ = work.shape
    bx0 = max(0, x - max(6, int(tw * 0.05)))
    by0 = max(0, y - max(6, int(th * 0.16)))
    bx1 = min(w, x + tw + max(6, int(tw * 0.05)))
    by1 = min(h, y + th + max(8, int(th * 0.22)))

    collar = max(10, int(min(h, w) * 0.02))
    cx0 = max(0, bx0 - collar)
    cy0 = max(0, by0 - collar)
    cx1 = min(w, bx1 + collar)
    cy1 = min(h, by1 + collar)

    croi = work[cy0:cy1, cx0:cx1]
    ch, cw, _ = croi.shape

    # Pad croi on outer image borders so MORPH_CLOSE doesn't smear edge-flush letters
    pt = 12 if cy0 == 0 else 0
    pb = 12 if cy1 == h else 0
    pl_pad = 12 if cx0 == 0 else 0
    pr_pad = 12 if cx1 == w else 0
    croi_pad = cv2.copyMakeBorder(croi, pt, pb, pl_pad, pr_pad, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    bg_est_pad = fast_local_bg_rgb(croi_pad)
    bg_est = bg_est_pad[pt : pt + ch, pl_pad : pl_pad + cw].astype(np.float32)

    color_diff = np.max(np.abs(croi.astype(np.float32) - bg_est), axis=2)
    fg_c = (color_diff > 12.0).astype(np.uint8)

    num_lbl, lbl = cv2.connectedComponents(fg_c, connectivity=8)
    product_labels = {0}
    if cy0 > 0:
        product_labels.update(np.unique(lbl[0, :]).tolist())
    if cy1 < h:
        product_labels.update(np.unique(lbl[ch - 1, :]).tolist())
    if cx0 > 0:
        product_labels.update(np.unique(lbl[:, 0]).tolist())
    if cx1 < w:
        product_labels.update(np.unique(lbl[:, cw - 1]).tolist())

    isolated_lut = np.ones(num_lbl, dtype=np.uint8) * 255
    for pl in product_labels:
        isolated_lut[pl] = 0
    isolated_mask = isolated_lut[lbl]

    inner_gate = np.zeros((ch, cw), dtype=np.uint8)
    inner_gate[(by0 - cy0) : (by1 - cy0), (bx0 - cx0) : (bx1 - cx0)] = 255
    isolated_mask = cv2.bitwise_and(isolated_mask, inner_gate)

    tmpl_mask_c = np.zeros((ch, cw), dtype=np.uint8)
    tmpl_mask_c[(y - cy0) : (y - cy0 + th), (x - cx0) : (x - cx0 + tw)] = (
        (glyph_crop > 50).astype(np.uint8) * 255
    )

    erase_mask = cv2.bitwise_or(isolated_mask, tmpl_mask_c)
    dil_k = max(5, int(round(tw * 0.03)) | 1)
    k_dil = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dil_k, dil_k))
    erase_mask = cv2.dilate(erase_mask, k_dil, iterations=1)

    product_mask = np.zeros(num_lbl, dtype=np.uint8)
    for pl in product_labels:
        if pl != 0:
            product_mask[pl] = 255
    prod_px = product_mask[lbl] > 0

    # If image already has transparent alpha around the watermark, punch alpha directly to 0!
    if alpha is not None:
        aroi = alpha[cy0:cy1, cx0:cx1]
        ring_a = (cv2.dilate(erase_mask, k_dil, iterations=2) > 0) & (erase_mask == 0) & (~prod_px)
        if np.sum(ring_a) >= 10 and np.mean(aroi[ring_a] < 30) > 0.50:
            # Surrounded by transparent background -> make erased watermark 100% transparent!
            aroi[erase_mask > 0] = 0
            croi[erase_mask > 0] = 255
            alpha[cy0:cy1, cx0:cx1] = aroi
            work[cy0:cy1, cx0:cx1] = croi
            return

    ring = (cv2.dilate(erase_mask, k_dil, iterations=2) > 0) & (erase_mask == 0) & (~prod_px)
    if np.sum(ring) >= 15:
        ring_vals = croi[ring].astype(np.float32)
        ring_std = float(np.mean(np.std(ring_vals, axis=0)))
        ring_med = np.median(ring_vals, axis=0).astype(np.uint8)
        if ring_std < 11.0:
            out_croi = croi.copy()
            out_croi[erase_mask > 0] = ring_med
            work[cy0:cy1, cx0:cx1] = out_croi
            return

    work[cy0:cy1, cx0:cx1] = cv2.inpaint(
        croi, erase_mask, inpaintRadius=max(3, dil_k // 2 + 1), flags=cv2.INPAINT_TELEA
    )


def process_single_file(file_path_str: str, preview_out_dir: str | None = None):
    path = Path(file_path_str)
    try:
        pil_im = Image.open(path)
        existing_alpha = None
        already_transparent = False
        if pil_im.mode in ("RGBA", "LA") or ("transparency" in pil_im.info):
            rgba_in = np.array(pil_im.convert("RGBA"))
            a_in = rgba_in[:, :, 3].copy()
            if np.any(a_in < 250):
                existing_alpha = a_in
                already_transparent = float(np.mean(a_in == 0)) > 0.06
                af = a_in[:, :, None].astype(np.float32) / 255.0
                rgb = np.clip(
                    rgba_in[:, :, :3].astype(np.float32) * af + 255.0 * (1.0 - af), 0, 255
                ).astype(np.uint8)
            else:
                rgb = rgba_in[:, :, :3]
        else:
            rgb = np.array(pil_im.convert("RGB"))

        h, w, _ = rgb.shape
        work = rgb.copy()
        work_alpha = existing_alpha.copy() if existing_alpha is not None else None

        wm_removed = 0
        for _ in range(2):
            hit = detect_watermark(work)
            if hit is None:
                break
            x, y, tw, th, glyph_crop = hit
            erase_watermark_box(work, work_alpha, x, y, tw, th, glyph_crop)
            wm_removed += 1

        # FAST SKIP: if image was already background-cleaned AND had 0 remaining watermarks, no disk write needed!
        if preview_out_dir is None and already_transparent and wm_removed == 0:
            return (True, False, True, "already_clean")

        if already_transparent and work_alpha is not None:
            alpha = work_alpha
            bg_removed = True
        else:
            bw = max(3, min(h, w) // 50)
            border_all = np.concatenate(
                [
                    work[:bw, :, :].reshape(-1, 3),
                    work[h - bw :, :, :].reshape(-1, 3),
                    work[:, :bw, :].reshape(-1, 3),
                    work[:, w - bw :, :].reshape(-1, 3),
                ],
                axis=0,
            ).astype(np.float32)

            border_lum = np.mean(border_all, axis=1)
            border_sat = np.max(border_all, axis=1) - np.min(border_all, axis=1)
            light_neutral = (border_lum > 170) & (border_sat < 28)

            alpha = np.full((h, w), 255, dtype=np.uint8)
            bg_removed = False

            if np.mean(light_neutral) >= 0.42:
                bg_samples = border_all[light_neutral]
                bg_med = np.median(bg_samples, axis=0)

                diff_from_med = np.linalg.norm(work.astype(np.float32) - bg_med, axis=2)
                sat_map = np.max(work, axis=2).astype(np.float32) - np.min(work, axis=2).astype(np.float32)

                gray_f = cv2.cvtColor(work, cv2.COLOR_RGB2GRAY).astype(np.float32)
                gx = cv2.Sobel(gray_f, cv2.CV_32F, 1, 0, ksize=3)
                gy = cv2.Sobel(gray_f, cv2.CV_32F, 0, 1, ksize=3)
                grad = np.sqrt(gx * gx + gy * gy)

                bg_noise = float(np.percentile(np.linalg.norm(bg_samples - bg_med, axis=1), 90))
                color_tol = max(16.0, min(35.0, bg_noise * 2.2 + 12.0))

                candidate_bg = (diff_from_med <= color_tol) & (sat_map <= 25.0) & (grad <= 26.0)

                num_labels, labels = cv2.connectedComponents(candidate_bg.astype(np.uint8), connectivity=8)
                border_labels = (
                    set(np.unique(labels[0, :]))
                    | set(np.unique(labels[h - 1, :]))
                    | set(np.unique(labels[:, 0]))
                    | set(np.unique(labels[:, w - 1]))
                )
                border_labels.discard(0)

                if border_labels:
                    lut = np.zeros(num_labels, dtype=np.uint8)
                    for lb in border_labels:
                        lut[lb] = 255
                    outer_bg = lut[labels]

                    fg_mask = 255 - outer_bg
                    if np.mean(fg_mask > 0) >= 0.004:
                        k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
                        fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_CLOSE, k3)
                        fg_eroded = cv2.erode(fg_mask, k3, iterations=1)
                        alpha = cv2.GaussianBlur(fg_eroded, (3, 3), 0.85)

                        edge_band = (alpha > 0) & (alpha < 250)
                        if np.any(edge_band):
                            a_f = (alpha[edge_band].astype(np.float32) / 255.0)[:, None]
                            unmixed = (
                                work[edge_band].astype(np.float32) - (1.0 - a_f) * bg_med[None, :]
                            ) / np.maximum(a_f, 0.25)
                            work[edge_band] = np.clip(unmixed, 0, 255).astype(np.uint8)

                        bg_removed = True

            if work_alpha is not None:
                alpha = np.minimum(alpha, work_alpha)
                if np.any(alpha < 250):
                    bg_removed = True

        work[alpha == 0] = 255

        if preview_out_dir is not None:
            pdir = Path(preview_out_dir)
            pdir.mkdir(parents=True, exist_ok=True)
            af = alpha[:, :, None].astype(np.float32) / 255.0
            on_white = np.clip(work.astype(np.float32) * af + 255.0 * (1.0 - af), 0, 255).astype(np.uint8)
            combo = np.concatenate([rgb, on_white], axis=1)
            Image.fromarray(combo).save(pdir / f"preview_{path.name}.jpg", "JPEG", quality=92)
            return (True, wm_removed > 0, bg_removed, "preview")

        ext = path.suffix.lower()
        tmp_path = path.with_name(f".tmp_{path.name}")

        if ext == ".png":
            bgra = cv2.cvtColor(np.dstack([work, alpha]), cv2.COLOR_RGBA2BGRA)
            cv2.imwrite(str(tmp_path), bgra)
        elif ext in (".jpg", ".jpeg"):
            af = alpha[:, :, None].astype(np.float32) / 255.0
            white_rgb = np.clip(work.astype(np.float32) * af + 255.0 * (1.0 - af), 0, 255).astype(np.uint8)
            cv2.imwrite(str(tmp_path), cv2.cvtColor(white_rgb, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
        else:
            bgra = cv2.cvtColor(np.dstack([work, alpha]), cv2.COLOR_RGBA2BGRA)
            ok_write = cv2.imwrite(str(tmp_path), bgra, [cv2.IMWRITE_WEBP_QUALITY, 88])
            if not ok_write:
                Image.fromarray(np.dstack([work, alpha]), "RGBA").save(tmp_path, "WEBP", quality=88, method=1)

        os.replace(tmp_path, path)
        return (True, wm_removed > 0, bg_removed, "updated")
    except Exception as exc:
        return (False, False, False, f"{path.name}: {exc}")


def main():
    ensure_templates_v2()

    if len(sys.argv) >= 4 and sys.argv[1] == "--preview":
        _init_worker(str(TEMPLATES_V2_NPZ))
        out_dir = sys.argv[2]
        for fn in sys.argv[3:]:
            fp = HS_DIR / fn if not Path(fn).exists() else Path(fn)
            res = process_single_file(str(fp), preview_out_dir=out_dir)
            print(fp.name, "->", res)
        return

    for p in HS_DIR.glob(".tmp_*"):
        try:
            p.unlink()
        except Exception:
            pass

    exts = {".webp", ".png", ".jpg", ".jpeg"}
    files = sorted(
        [
            str(p)
            for p in HS_DIR.iterdir()
            if p.is_file() and not p.name.startswith(".tmp_") and p.suffix.lower() in exts
        ]
    )
    total = len(files)
    if total == 0:
        print("No images found in public/shop/hs/")
        return

    workers = max(2, min(12, (os.cpu_count() or 4)))
    print(f"Scanning & cleaning {total} images in {HS_DIR} using {workers} parallel workers...")
    t0 = time.time()

    done = 0
    ok_count = 0
    wm_count = 0
    updated_count = 0
    already_clean_count = 0
    errors = []

    with ProcessPoolExecutor(max_workers=workers, initializer=_init_worker, initargs=(str(TEMPLATES_V2_NPZ),)) as pool:
        futures = [pool.submit(process_single_file, f) for f in files]
        for fut in as_completed(futures):
            ok, wm, bg, note = fut.result()
            done += 1
            if ok:
                ok_count += 1
                if wm:
                    wm_count += 1
                if note == "already_clean":
                    already_clean_count += 1
                else:
                    updated_count += 1
            else:
                errors.append(note)

            if done % 500 == 0 or done == total:
                elapsed = time.time() - t0
                rate = done / max(elapsed, 0.01)
                print(
                    f"  [{done:4d}/{total}] ({rate:6.1f} img/s) | newly_erased_wm: {wm_count} | rewritten: {updated_count} | already_clean: {already_clean_count}",
                    flush=True,
                )

    elapsed = time.time() - t0
    print(
        f"\nDone in {elapsed:.1f}s! Checked: {ok_count}/{total} | Newly erased watermarks: {wm_count} | Already clean: {already_clean_count}"
    )
    if errors:
        print(f"Errors ({len(errors)}):", errors[:10])


if __name__ == "__main__":
    main()
