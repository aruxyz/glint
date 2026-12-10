use std::collections::HashMap;
use std::io::Read;
use std::path::Path;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use tauri::{AppHandle, Emitter};
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::media::{probe_clip, std_command_bg};
use crate::models::{DetectedKillEvent, KillScanProgressEvent, ScanClipKillsResult};

pub const KILL_SCAN_PROGRESS_EVENT: &str = "kill-scan-progress";
const ROI_WIDTH: usize = 320;
const ROI_HEIGHT: usize = 180;
const FRAME_BYTES: usize = ROI_WIDTH * ROI_HEIGHT * 3;
const SAMPLE_FPS: f64 = 2.0;
const KILL_COOLDOWN_SEC: f64 = 1.5;
const MIN_KILL_CONFIDENCE: f64 = 0.55;

#[derive(Clone, Default)]
pub struct KillScanManager {
    active: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

impl KillScanManager {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn register(&self, job_id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        let mut guard = self.active.lock().expect("kill scan lock poisoned");
        guard.insert(job_id.to_string(), flag.clone());
        flag
    }

    pub fn cancel(&self, job_id: &str) -> bool {
        let guard = self.active.lock().expect("kill scan lock poisoned");
        if let Some(flag) = guard.get(job_id) {
            flag.store(true, Ordering::SeqCst);
            true
        } else {
            false
        }
    }

    pub fn remove(&self, job_id: &str) {
        let mut guard = self.active.lock().expect("kill scan lock poisoned");
        guard.remove(job_id);
    }
}

pub fn normalize_supported_game(raw: &str) -> AppResult<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "valorant" => Ok("valorant"),
        "cs2" => Ok("cs2"),
        other => Err(AppError::InvalidInput(format!(
            "Unsupported kill scan game '{other}'. Expected 'valorant' or 'cs2'."
        ))),
    }
}

pub fn build_kill_scan_ffmpeg_args(
    file_path: &Path,
    start_sec: Option<f64>,
    end_sec: Option<f64>,
) -> Vec<String> {
    let mut args = vec![
        "-hide_banner".to_string(),
        "-loglevel".to_string(),
        "error".to_string(),
    ];
    let start = start_sec.filter(|v| v.is_finite() && *v >= 0.0).unwrap_or(0.0);
    if start > 0.0 {
        args.extend(["-ss".to_string(), format!("{start:.3}")]);
    }
    if let Some(end) = end_sec.filter(|v| v.is_finite() && *v > start) {
        args.extend(["-t".to_string(), format!("{:.3}", end - start)]);
    }
    args.extend([
        "-i".to_string(),
        file_path.to_string_lossy().to_string(),
        "-vf".to_string(),
        format!(
            "fps={SAMPLE_FPS},crop=iw*0.35:ih*0.35:iw*0.65:0,scale={ROI_WIDTH}:{ROI_HEIGHT},format=rgb24"
        ),
        "-f".to_string(),
        "rawvideo".to_string(),
        "-pix_fmt".to_string(),
        "rgb24".to_string(),
        "pipe:1".to_string(),
    ]);
    args
}

/// Clean-room ROI heuristic for top-right killfeed banners in Valorant and CS2.
/// Scans horizontal bands in the upper 75% of the ROI for accent colors,
/// high-contrast text edges, and temporal onset against the previous frame.
pub fn score_roi_frame_rgb(rgb: &[u8], prev_rgb: Option<&[u8]>, game: &str) -> f64 {
    if rgb.len() != FRAME_BYTES {
        return 0.0;
    }

    let scan_rows = (ROI_HEIGHT * 3) / 4;
    let mut best_band_score = 0.0_f64;
    let band_height = 14usize;

    let mut y = 4usize;
    while y + band_height <= scan_rows {
        let mut accent_pixels = 0usize;
        let mut bright_text_pixels = 0usize;
        let mut edge_transitions = 0usize;
        let mut delta_pixels = 0usize;

        for row in y..(y + band_height) {
            let row_off = row * ROI_WIDTH * 3;
            let mut prev_luma = 0i32;

            // Killfeed banners align to the right half of the top-right ROI.
            for x in (ROI_WIDTH / 4)..ROI_WIDTH {
                let idx = row_off + x * 3;
                let r = rgb[idx] as i32;
                let g = rgb[idx + 1] as i32;
                let b = rgb[idx + 2] as i32;
                let luma = (r * 30 + g * 59 + b * 11) / 100;

                if x > ROI_WIDTH / 4 && (luma - prev_luma).abs() > 42 {
                    edge_transitions += 1;
                }
                prev_luma = luma;

                if luma > 205 {
                    bright_text_pixels += 1;
                }

                let is_accent = match game {
                    "valorant" => {
                        let is_teal = g > r + 25 && b > r + 25 && g > 110;
                        let is_red = r > g + 35 && r > b + 35 && r > 130;
                        let is_gold = r > 170 && g > 140 && b < 95;
                        is_teal || is_red || is_gold
                    }
                    _ => {
                        let is_cs_red = r > 155 && g < 85 && b < 85;
                        let is_cs_dark_pill = r < 45 && g < 45 && b < 55;
                        is_cs_red || is_cs_dark_pill
                    }
                };
                if is_accent {
                    accent_pixels += 1;
                }

                if let Some(prev) = prev_rgb {
                    let dr = (r - prev[idx] as i32).abs();
                    let dg = (g - prev[idx + 1] as i32).abs();
                    let db = (b - prev[idx + 2] as i32).abs();
                    if dr + dg + db > 90 {
                        delta_pixels += 1;
                    }
                }
            }
        }

        let band_pixels = (band_height * (ROI_WIDTH - ROI_WIDTH / 4)) as f64;
        let accent_ratio = (accent_pixels as f64 / band_pixels).min(1.0);
        let text_ratio = (bright_text_pixels as f64 / band_pixels).min(1.0);
        let edge_ratio = (edge_transitions as f64 / (band_pixels * 0.25)).min(1.0);
        let delta_bonus = if prev_rgb.is_some() {
            ((delta_pixels as f64 / band_pixels) * 1.4).min(0.25)
        } else {
            0.10
        };

        let score = if accent_ratio > 0.08 && edge_ratio > 0.06 {
            (accent_ratio * 0.45 + text_ratio * 0.25 + edge_ratio * 0.30 + delta_bonus)
                .clamp(0.0, 1.0)
        } else {
            0.0
        };
        if score > best_band_score {
            best_band_score = score;
        }
        y += 6;
    }

    best_band_score
}

fn format_timestamp_label(ts_sec: f64) -> String {
    let mins = (ts_sec / 60.0).floor() as u64;
    let secs = ts_sec - (mins as f64 * 60.0);
    format!("{mins}:{secs:04.1}")
}

pub fn deduplicate_kill_events(
    candidates: &[(f64, f64)],
    game: &str,
    cooldown_sec: f64,
) -> Vec<DetectedKillEvent> {
    let mut events = Vec::new();
    let mut last_accepted_ts: Option<f64> = None;

    for &(ts_sec, confidence) in candidates {
        if confidence < MIN_KILL_CONFIDENCE {
            continue;
        }
        if let Some(prev_ts) = last_accepted_ts {
            if ts_sec - prev_ts < cooldown_sec {
                continue;
            }
        }
        last_accepted_ts = Some(ts_sec);
        let idx = events.len() + 1;
        events.push(DetectedKillEvent {
            id: Uuid::new_v4().to_string(),
            timestamp_sec: (ts_sec * 100.0).round() / 100.0,
            confidence: (confidence * 1000.0).round() / 1000.0,
            game: game.to_string(),
            label: format!("Kill #{idx} @ {}", format_timestamp_label(ts_sec)),
        });
    }
    events
}

fn emit_scan_progress(app: &AppHandle, job_id: &str, progress: f64, status: &str) {
    let _ = app.emit(
        KILL_SCAN_PROGRESS_EVENT,
        KillScanProgressEvent {
            job_id: job_id.to_string(),
            progress: progress.clamp(0.0, 1.0),
            status: status.to_string(),
        },
    );
}

pub async fn run_kill_scan(
    app: AppHandle,
    manager: KillScanManager,
    file_path: String,
    game: String,
    start_sec: Option<f64>,
    end_sec: Option<f64>,
) -> AppResult<ScanClipKillsResult> {
    let normalized_game = normalize_supported_game(&game)?;
    let path = Path::new(&file_path);
    if !path.is_file() {
        return Err(AppError::NotFound(format!(
            "Clip file not found: {file_path}"
        )));
    }

    let probe = probe_clip(path).await.ok();
    let clip_duration = probe.map(|p| p.duration_sec).unwrap_or(30.0).max(0.5);
    let effective_start = start_sec.filter(|v| v.is_finite() && *v >= 0.0).unwrap_or(0.0);
    let effective_end = end_sec
        .filter(|v| v.is_finite() && *v > effective_start)
        .unwrap_or(clip_duration);
    let scan_duration = (effective_end - effective_start).max(0.5);
    let expected_frames = (scan_duration * SAMPLE_FPS).ceil().max(1.0);

    let job_id = Uuid::new_v4().to_string();
    let cancelled = manager.register(&job_id);
    emit_scan_progress(&app, &job_id, 0.0, "scanning");

    let args = build_kill_scan_ffmpeg_args(path, Some(effective_start), Some(effective_end));
    let job_id_bg = job_id.clone();
    let app_bg = app.clone();
    let cancelled_bg = cancelled.clone();
    let manager_bg = manager.clone();

    let result = tauri::async_runtime::spawn_blocking(move || -> AppResult<ScanClipKillsResult> {
        let mut child = std_command_bg("ffmpeg")
            .args(&args)
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| AppError::Process(format!("Failed to launch ffmpeg kill scanner: {e}")))?;

        let mut stdout = child
            .stdout
            .take()
            .ok_or_else(|| AppError::Process("Kill scanner stdout unavailable".to_string()))?;

        let mut buf = vec![0u8; FRAME_BYTES];
        let mut prev_buf: Option<Vec<u8>> = None;
        let mut frame_idx = 0usize;
        let mut candidates = Vec::new();
        let mut last_reported_pct = 0i32;

        loop {
            if cancelled_bg.load(Ordering::SeqCst) {
                let _ = child.kill();
                let _ = child.wait();
                emit_scan_progress(&app_bg, &job_id_bg, 0.0, "cancelled");
                return Ok(ScanClipKillsResult {
                    job_id: job_id_bg,
                    events: Vec::new(),
                });
            }

            match stdout.read_exact(&mut buf) {
                Ok(()) => {
                    let score = score_roi_frame_rgb(&buf, prev_buf.as_deref(), normalized_game);
                    let ts_sec = effective_start + (frame_idx as f64 / SAMPLE_FPS);
                    if score >= MIN_KILL_CONFIDENCE {
                        candidates.push((ts_sec, score));
                    }
                    prev_buf = Some(buf.clone());
                    frame_idx += 1;

                    let progress = (frame_idx as f64 / expected_frames).clamp(0.0, 0.99);
                    let pct = (progress * 100.0) as i32;
                    if pct >= last_reported_pct + 5 {
                        last_reported_pct = pct;
                        emit_scan_progress(&app_bg, &job_id_bg, progress, "scanning");
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => break,
                Err(e) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    emit_scan_progress(&app_bg, &job_id_bg, 0.0, "error");
                    return Err(AppError::Process(format!(
                        "Error reading kill scanner frame stream: {e}"
                    )));
                }
            }
        }

        let _ = child.wait();
        if cancelled_bg.load(Ordering::SeqCst) {
            emit_scan_progress(&app_bg, &job_id_bg, 0.0, "cancelled");
            return Ok(ScanClipKillsResult {
                job_id: job_id_bg,
                events: Vec::new(),
            });
        }

        let events = deduplicate_kill_events(&candidates, normalized_game, KILL_COOLDOWN_SEC);
        emit_scan_progress(&app_bg, &job_id_bg, 1.0, "done");
        Ok(ScanClipKillsResult {
            job_id: job_id_bg,
            events,
        })
    })
    .await
    .map_err(|e| AppError::Process(format!("Kill scanner task panicked: {e}")))?;

    manager_bg.remove(&job_id);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paint_rect(
        buf: &mut [u8],
        x0: usize,
        y0: usize,
        w: usize,
        h: usize,
        rgb: [u8; 3],
    ) {
        for y in y0..(y0 + h).min(ROI_HEIGHT) {
            for x in x0..(x0 + w).min(ROI_WIDTH) {
                let idx = (y * ROI_WIDTH + x) * 3;
                buf[idx..idx + 3].copy_from_slice(&rgb);
            }
        }
    }

    #[test]
    fn builds_top_right_roi_ffmpeg_args() {
        let args = build_kill_scan_ffmpeg_args(
            Path::new(r"C:\Clips\valorant.mp4"),
            Some(4.0),
            Some(19.0),
        );
        assert!(args.windows(2).any(|w| w == ["-ss", "4.000"]));
        assert!(args.windows(2).any(|w| w == ["-t", "15.000"]));
        let vf = args
            .windows(2)
            .find(|w| w[0] == "-vf")
            .map(|w| w[1].as_str())
            .expect("-vf");
        assert!(vf.contains("fps=2,crop=iw*0.35:ih*0.35:iw*0.65:0,scale=320:180,format=rgb24"));
    }

    #[test]
    fn scores_valorant_and_cs2_killfeed_banners_above_blank_frames() {
        let blank = vec![24u8; FRAME_BYTES];
        assert!(score_roi_frame_rgb(&blank, None, "valorant") < 0.1);
        assert!(score_roi_frame_rgb(&blank, None, "cs2") < 0.1);

        let mut val_frame = blank.clone();
        paint_rect(&mut val_frame, 140, 12, 160, 16, [20, 210, 195]);
        for x in (150..290).step_by(6) {
            paint_rect(&mut val_frame, x, 16, 3, 8, [245, 245, 245]);
        }
        assert!(score_roi_frame_rgb(&val_frame, Some(&blank), "valorant") >= MIN_KILL_CONFIDENCE);

        let mut cs2_frame = blank.clone();
        paint_rect(&mut cs2_frame, 140, 12, 160, 16, [190, 35, 35]);
        for x in (150..290).step_by(6) {
            paint_rect(&mut cs2_frame, x, 16, 3, 8, [250, 250, 250]);
        }
        assert!(score_roi_frame_rgb(&cs2_frame, Some(&blank), "cs2") >= MIN_KILL_CONFIDENCE);
    }

    #[test]
    fn deduplicates_kill_candidates_with_cooldown() {
        let candidates = vec![
            (4.0, 0.82),
            (4.5, 0.91),
            (5.0, 0.77),
            (6.0, 0.85),
            (7.0, 0.30),
        ];
        let events = deduplicate_kill_events(&candidates, "valorant", KILL_COOLDOWN_SEC);
        assert_eq!(events.len(), 2);
        assert!((events[0].timestamp_sec - 4.0).abs() < 0.01);
        assert!((events[1].timestamp_sec - 6.0).abs() < 0.01);
        assert_eq!(events[0].label, "Kill #1 @ 0:04.0");
        assert_eq!(events[1].label, "Kill #2 @ 0:06.0");
    }
}
