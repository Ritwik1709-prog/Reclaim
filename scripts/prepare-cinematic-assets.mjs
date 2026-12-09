import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT_DIR = process.cwd();
const MASTERS_DIR = path.join(ROOT_DIR, 'cinematic-masters');
const OUTPUT_DIR = path.join(ROOT_DIR, 'client', 'public', 'cinematic');

const DEFAULT_FFMPEG_BIN =
  process.env.FFMPEG_BIN_DIR ||
  'C:\\Users\\sures\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin';

const FFMPEG_EXE = process.platform === 'win32'
  ? path.join(DEFAULT_FFMPEG_BIN, 'ffmpeg.exe')
  : 'ffmpeg';
const FFPROBE_EXE = process.platform === 'win32'
  ? path.join(DEFAULT_FFMPEG_BIN, 'ffprobe.exe')
  : 'ffprobe';

const ASSET_VERSION = '1.0.0';

const SCENE_DEFINITIONS = [
  {
    id: '01',
    file: 'RECLAIM_01_4K_Fine_Detail.mp4',
    chapterNumber: '00',
    chapterLabel: 'THE ANATOMY OF RECOVERY',
    title: 'The Anatomy of Recovery.',
    subtitle: 'Everything lost deserves a way back.',
    scrollVhDesktop: 180,
    scrollVhMobile: 115,
    transitionIn: { type: 'none', durationRatio: 0 },
    text: {
      align: 'left',
      enterStart: 0.0,
      enterEnd: 0.0,
      holdEnd: 0.24,
      exitEnd: 0.36
    }
  },
  {
    id: '02',
    file: 'RECLAIM_02_4K_Fine_Detail.mp4',
    chapterNumber: '01',
    chapterLabel: '01 / IDENTIFICATION',
    title: 'Every detail matters.',
    subtitle:
      'A colour. A mark. A familiar design. Every characteristic brings a lost item closer to its owner.',
    scrollVhDesktop: 110,
    scrollVhMobile: 85,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'right',
      enterStart: 0.50,
      enterEnd: 0.64,
      holdEnd: 0.88,
      exitEnd: 0.98
    }
  },
  {
    id: '03',
    file: 'RECLAIM_03_4K_Fine_Detail.mp4',
    chapterNumber: '02',
    chapterLabel: '02 / INTELLIGENT MATCHING',
    title: 'Intelligence meets instinct.',
    subtitle:
      'RECLAIM compares descriptions, categories, locations and identifying characteristics to reveal meaningful connections.',
    scrollVhDesktop: 150,
    scrollVhMobile: 100,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'left',
      placement: 'bottom-left',
      enterStart: 0.16,
      enterEnd: 0.32,
      holdEnd: 0.78,
      exitEnd: 0.94
    }
  },
  {
    id: '04',
    file: 'RECLAIM_04_4K_Fine_Detail.mp4',
    chapterNumber: '03',
    chapterLabel: '03 / OWNERSHIP VERIFICATION',
    title: 'Ownership is more than a claim.',
    subtitle:
      'Confidential details help distinguish genuine ownership from an unsupported assumption.',
    scrollVhDesktop: 160,
    scrollVhMobile: 105,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'left',
      enterStart: 0.36,
      enterEnd: 0.50,
      holdEnd: 0.84,
      exitEnd: 0.96
    }
  },
  {
    id: '05',
    file: 'RECLAIM_05_4K_Fine_Detail.mp4',
    chapterNumber: '04',
    chapterLabel: '04 / TRUST',
    title: 'Trust, engineered.',
    subtitle:
      'A potential match is only the beginning. Verification and authorized review come next.',
    scrollVhDesktop: 110,
    scrollVhMobile: 85,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'right',
      enterStart: 0.52,
      enterEnd: 0.66,
      holdEnd: 0.88,
      exitEnd: 0.98
    }
  },
  {
    id: '06A',
    file: 'RECLAIM_06A_4K_Fine_Detail.mp4',
    chapterNumber: '05',
    chapterLabel: '05 / SECURITY',
    title: 'Security by design.',
    subtitle:
      'Protected evidence and controlled approvals create a safer path to recovery.',
    scrollVhDesktop: 150,
    scrollVhMobile: 100,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'left',
      enterStart: 0.14,
      enterEnd: 0.28,
      holdEnd: 0.82,
      exitEnd: 0.96
    }
  },
  {
    id: '06B',
    file: 'RECLAIM_06B_4K_Fine_Detail.mp4',
    chapterNumber: '05',
    chapterLabel: '05 / SECURITY',
    title: 'Verified. Not assumed.',
    subtitle:
      'Only after authorized approval does the recovery process move forward.',
    scrollVhDesktop: 85,
    scrollVhMobile: 75,
    transitionIn: { type: 'soft-cut', durationRatio: 0.08 },
    text: {
      align: 'left',
      enterStart: 0.12,
      enterEnd: 0.28,
      holdEnd: 0.80,
      exitEnd: 0.95
    }
  },
  {
    id: '07',
    file: 'RECLAIM_07_4K_Fine_Detail.mp4',
    chapterNumber: '06',
    chapterLabel: '06 / RECOVERY',
    title: 'A way back.',
    subtitle:
      'From identifying a lost belonging to confirming its return, every step brings recovery closer.',
    scrollVhDesktop: 100,
    scrollVhMobile: 85,
    transitionIn: { type: 'chapter-dip', durationRatio: 0.12 },
    text: {
      align: 'left',
      enterStart: 0.12,
      enterEnd: 0.24,
      holdEnd: 0.56,
      exitEnd: 0.70
    }
  },
  {
    id: '08',
    file: 'RECLAIM_08_4K_Fine_Detail.mp4',
    chapterNumber: '07',
    chapterLabel: '07 / RETURN',
    title: 'Everything belongs somewhere.',
    subtitle:
      'Find what matters. Verify what is yours. Reclaim what was lost.',
    scrollVhDesktop: 150,
    scrollVhMobile: 110,
    transitionIn: { type: 'direct', durationRatio: 0 },
    text: {
      align: 'left',
      enterStart: 0.60,
      enterEnd: 0.74,
      holdEnd: 1.0,
      exitEnd: 1.0
    }
  }
];

const DELIVERY_TIERS = [
  { key: '720p', width: 1280, height: 720, quality: 82 },
  { key: '1080p', width: 1920, height: 1080, quality: 85 }
];

async function runBinary(bin, args) {
  try {
    return await execFileAsync(bin, args, { maxBuffer: 10 * 1024 * 1024 });
  } catch (err) {
    // Fallback to PATH if configured directory doesn't exist
    if (err.code === 'ENOENT') {
      const base = path.basename(bin);
      return execFileAsync(base, args, { maxBuffer: 10 * 1024 * 1024 });
    }
    throw err;
  }
}

async function probeMaster(filePath) {
  const { stdout } = await runBinary(FFPROBE_EXE, [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-count_frames',
    '-show_entries',
    'stream=width,height,r_frame_rate,nb_read_frames,duration',
    '-of',
    'json',
    filePath
  ]);
  const parsed = JSON.parse(stdout);
  const stream = parsed.streams?.[0];
  if (!stream) throw new Error(`No video stream found in ${filePath}`);
  const [num, den] = String(stream.r_frame_rate || '24/1').split('/').map(Number);
  return {
    width: Number(stream.width),
    height: Number(stream.height),
    fps: den ? num / den : 24,
    frameCount: Number(stream.nb_read_frames),
    durationSeconds: Number(stream.duration)
  };
}

async function extractTierFrames(masterPath, outDir, tier) {
  await fs.mkdir(outDir, { recursive: true });
  const pattern = path.join(outDir, 'frame_%04d.webp');
  await runBinary(FFMPEG_EXE, [
    '-y',
    '-v',
    'error',
    '-i',
    masterPath,
    '-vf',
    `scale=${tier.width}:${tier.height}:flags=lanczos`,
    '-c:v',
    'libwebp',
    '-quality',
    String(tier.quality),
    '-compression_level',
    '4',
    '-start_number',
    '0',
    pattern
  ]);
}

async function extractPoster(masterPath, outPath, posterFrameIndex) {
  await runBinary(FFMPEG_EXE, [
    '-y',
    '-v',
    'error',
    '-i',
    masterPath,
    '-vf',
    `select='eq(n,${posterFrameIndex})',scale=1280:720:flags=lanczos`,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    '86',
    outPath
  ]);
}

async function validateDirectoryFrames(dir, expectedCount) {
  const entries = await fs.readdir(dir);
  const webpFiles = entries.filter((f) => /^frame_\d{4}\.webp$/.test(f)).sort();
  if (webpFiles.length !== expectedCount) {
    throw new Error(
      `Frame count mismatch in ${dir}: expected ${expectedCount}, found ${webpFiles.length}`
    );
  }
  let totalBytes = 0;
  for (let i = 0; i < expectedCount; i++) {
    const expectedName = `frame_${String(i).padStart(4, '0')}.webp`;
    if (webpFiles[i] !== expectedName) {
      throw new Error(`Missing or misnamed frame in ${dir}: expected ${expectedName}`);
    }
    const stat = await fs.stat(path.join(dir, expectedName));
    if (stat.size < 256) {
      throw new Error(`Corrupt or empty frame detected: ${path.join(dir, expectedName)}`);
    }
    totalBytes += stat.size;
  }
  return totalBytes;
}

async function main() {
  console.log('Preparing RECLAIM cinematic assets...');
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const manifestScenes = [];
  let grandTotalBytes = 0;
  let totalFrames = 0;
  const tierTotals = { '720p': 0, '1080p': 0 };

  for (const def of SCENE_DEFINITIONS) {
    const masterPath = path.join(MASTERS_DIR, def.file);
    await fs.access(masterPath);
    const meta = await probeMaster(masterPath);

    console.log(
      `Scene ${def.id}: ${meta.width}x${meta.height} @ ${meta.fps}fps, ${meta.frameCount} frames`
    );

    const sceneOutBase = path.join(OUTPUT_DIR, 'frames', def.id);
    const posterDir = path.join(OUTPUT_DIR, 'posters');
    await fs.mkdir(posterDir, { recursive: true });

    // Representative poster (01 uses initial backpack, others use midpoint)
    const posterIndex = def.id === '01' ? 0 : Math.floor(meta.frameCount * 0.65);
    const posterRel = `/cinematic/posters/scene_${def.id}.webp`;
    await extractPoster(masterPath, path.join(posterDir, `scene_${def.id}.webp`), posterIndex);
    const posterStat = await fs.stat(path.join(posterDir, `scene_${def.id}.webp`));
    grandTotalBytes += posterStat.size;

    const resolutions = {};
    for (const tier of DELIVERY_TIERS) {
      const tierDir = path.join(sceneOutBase, tier.key);
      await extractTierFrames(masterPath, tierDir, tier);
      const bytes = await validateDirectoryFrames(tierDir, meta.frameCount);
      tierTotals[tier.key] += bytes;
      grandTotalBytes += bytes;
      resolutions[tier.key] = {
        width: tier.width,
        height: tier.height,
        pathPattern: `/cinematic/frames/${def.id}/${tier.key}/frame_{index}.webp`,
        totalBytes: bytes
      };
    }

    totalFrames += meta.frameCount;

    manifestScenes.push({
      id: def.id,
      chapterNumber: def.chapterNumber,
      chapterLabel: def.chapterLabel,
      title: def.title,
      subtitle: def.subtitle,
      frameCount: meta.frameCount,
      fps: meta.fps,
      masterDimensions: { width: meta.width, height: meta.height },
      scrollVhDesktop: def.scrollVhDesktop,
      scrollVhMobile: def.scrollVhMobile,
      poster: posterRel,
      resolutions,
      transitionIn: def.transitionIn,
      text: def.text
    });
  }

  const manifest = {
    version: ASSET_VERSION,
    generatedAt: new Date().toISOString(),
    totalFrames,
    totalScrollVhDesktop: manifestScenes.reduce((sum, s) => sum + s.scrollVhDesktop, 0),
    totalScrollVhMobile: manifestScenes.reduce((sum, s) => sum + s.scrollVhMobile, 0),
    backgroundHex: '#000000',
    deliveryTiers: DELIVERY_TIERS.map((t) => t.key),
    scenes: manifestScenes
  };

  const manifestPath = path.join(OUTPUT_DIR, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  console.log('\nAsset preparation complete!');
  console.log(`Total source frames: ${totalFrames}`);
  console.log(`720p tier total: ${(tierTotals['720p'] / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`1080p tier total: ${(tierTotals['1080p'] / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Grand total output: ${(grandTotalBytes / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Manifest written to: ${manifestPath}`);
}

main().catch((err) => {
  console.error('Failed to prepare cinematic assets:', err);
  process.exit(1);
});
