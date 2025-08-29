// index.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const ytdl = require('ytdl-core');
const ffmpeg = require('fluent-ffmpeg');
const puppeteer = require('puppeteer-core'); // use puppeteer-core and provide CHROMIUM_PATH in env/docker
const axios = require('axios');
const FormData = require('form-data');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Storage root
const STORAGE_ROOT = process.env.STORAGE_ROOT || path.join(__dirname, 'storage');
if (!fs.existsSync(STORAGE_ROOT)) fs.mkdirSync(STORAGE_ROOT, { recursive: true });

// Serve storage (screenshots/audio/results)
app.use('/storage', express.static(STORAGE_ROOT));

const PORT = process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';

// Env keys for external services
const ELEVENLABS_KEY = process.env.ELEVENLABS_KEY || null;
const ELEVENLABS_SCRIBE_URL = process.env.ELEVENLABS_SCRIBE_URL || 'https://api.elevenlabs.io/v1/speech-to-text'; // placeholder
const GPTZERO_KEY = process.env.GPTZERO_KEY || null;
const GPTZERO_URL = process.env.GPTZERO_URL || 'https://api.gptzero.example/analyze'; // placeholder

// Helper: launch puppeteer with executable path from env
async function launchBrowser() {
  const executablePath = process.env.CHROMIUM_PATH || '/usr/bin/chromium-browser' || '/usr/bin/chromium';
  return puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    executablePath,
  });
}

// Helper: run ffmpeg conversion (returns Promise)
function convertToWav(inputStream, outPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputStream)
      .audioFrequency(16000)
      .audioChannels(1)
      .audioCodec('pcm_s16le')
      .format('wav')
      .on('error', (err) => reject(err))
      .on('end', () => resolve(outPath))
      .save(outPath);
  });
}

// Fallback mock for ElevenLabs Scribe (if API key missing)
async function transcribeWithElevenLabsMock(wavPath) {
  // Very naive mock: split every ~6 seconds chunk into a sentence
  return {
    sentences: [
      // each sentence: { text, start: seconds, end: seconds, speaker: "Speaker 1", words: [{text,start,end}] }
      { text: "This is a mocked transcription.", start: 0.0, end: 3.2, speaker: "Speaker 1", words: [{ text: "This", start: 0.0, end: 0.3 }, { text: "is", start: 0.3, end: 0.5 }] }
    ]
  };
}

// Call ElevenLabs Scribe (placeholder; must adapt to real API)
async function transcribeWithElevenLabs(wavPath) {
  if (!ELEVENLABS_KEY) {
    console.warn('ELEVENLABS_KEY not provided, using mock transcription.');
    return transcribeWithElevenLabsMock(wavPath);
  }

  const form = new FormData();
  form.append('file', fs.createReadStream(wavPath));
  // add any additional fields as required by actual ElevenLabs Scribe API

  const headers = { ...form.getHeaders(), 'xi-api-key': ELEVENLABS_KEY };

  const resp = await axios.post(ELEVENLABS_SCRIBE_URL, form, { headers, maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 5 * 60 * 1000 });
  // NOTE: parse resp.data to extract sentences with word-level timestamps & speaker diarization
  // This code assumes resp.data has desired structure; adapt as real response format.
  return resp.data;
}

// GPTZero call (placeholder)
async function callGPTZero(text) {
  if (!GPTZERO_KEY) {
    // Simple heuristic mock: longer sentences with complex words -> lower AI prob (i.e., more human),
    // very polished/short repetitive sentences -> higher AI prob. This is only for dev/test.
    const words = text.split(/\s+/).filter(Boolean);
    const avgWordLen = words.reduce((s, w) => s + w.length, 0) / Math.max(1, words.length);
    let score = 0.5;
    if (avgWordLen > 5) score -= 0.15;
    if (words.length > 20) score -= 0.1;
    score = Math.min(0.99, Math.max(0.01, score));
    return { ai_probability: parseFloat(score.toFixed(3)) };
  }

  // Real request placeholder (adapt to GPTZero API spec)
  const resp = await axios.post(GPTZERO_URL, { text }, { headers: { Authorization: `Bearer ${GPTZERO_KEY}` } });
  return resp.data;
}

// GET / -> simple UI page (frontend)
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// POST /analyze { url }
app.post('/analyze', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || !ytdl.validateURL(url)) {
      return res.status(400).json({ error: 'Invalid or missing YouTube URL' });
    }

    const id = uuidv4();
    const baseDir = path.join(STORAGE_ROOT, id);
    fs.mkdirSync(baseDir, { recursive: true });

    // Start processing (synchronous in this implementation)
    // 1) Puppeteer screenshot
    let browser;
    let screenshotPath = path.join(baseDir, 'thumbnail.png');
    try {
      browser = await launchBrowser();
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 720 });
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 60 * 1000 });

      // Wait for video element
      try {
        await page.waitForSelector('video', { timeout: 8000 });
        // Try to play (muted)
        const started = await page.evaluate(async () => {
          const v = document.querySelector('video');
          if (!v) return false;
          try { v.muted = true; await v.play(); } catch (e) { /* ignore play failures */ }
          return !v.paused;
        });

        // Wait until it's actually playing (or timeout)
        if (!started) {
          await page.waitForFunction(() => {
            const v = document.querySelector('video');
            return v && !v.paused;
          }, { timeout: 8000 }).catch(() => {});
        }

        // capture screenshot of video element if possible
        const videoHandle = await page.$('video');
        if (videoHandle) {
          await videoHandle.screenshot({ path: screenshotPath }).catch(async () => {
            // fallback to full page
            await page.screenshot({ path: screenshotPath, fullPage: false });
          });
        } else {
          await page.screenshot({ path: screenshotPath, fullPage: false });
        }
      } catch (err) {
        // no video element found; fallback to page screenshot
        console.warn('No video element or playback did not start:', err.message);
        await page.screenshot({ path: screenshotPath, fullPage: false });
      }

      await page.close();
      await browser.close();
    } catch (err) {
      if (browser) await browser.close().catch(()=>{});
      console.error('Puppeteer error:', err);
      // continue — we may still try to download audio
    }

    // 2) Download audio via ytdl-core and convert to wav
    const audioWavPath = path.join(baseDir, 'audio.wav');
    const audioStream = ytdl(url, { filter: 'audioonly', quality: 'highestaudio', highWaterMark: 1 << 25 });

    try {
      await convertToWav(audioStream, audioWavPath);
    } catch (err) {
      console.error('FFmpeg conversion error:', err.message);
      // abort with error
      return res.status(500).json({ error: 'Audio processing failed', detail: err.message });
    }

    // 3) Transcribe (ElevenLabs)
    let transcription;
    try {
      transcription = await transcribeWithElevenLabs(audioWavPath);
    } catch (err) {
      console.error('Transcription error:', err.message);
      // fallback to mock
      transcription = await transcribeWithElevenLabsMock(audioWavPath);
    }

    // transcription expected to include array of sentences with text/start/end/speaker/words
    const sentences = transcription.sentences || transcription.data || [];

    // 4) For each sentence, call GPTZero (or mock) to get ai_probability
    for (const s of sentences) {
      try {
        const g = await callGPTZero(s.text);
        s.ai_probability = g.ai_probability ?? (g.aiProbability || 0);
      } catch (err) {
        console.warn('GPTZero call failed for sentence, using 0.5 fallback', err.message);
        s.ai_probability = 0.5;
      }
    }

    // 5) Persist result as JSON
    const result = {
      id,
      url,
      screenshot: screenshotPath ? `/storage/${id}/thumbnail.png` : null,
      audio: `/storage/${id}/audio.wav`,
      createdAt: new Date().toISOString(),
      transcript: sentences
    };
    fs.writeFileSync(path.join(baseDir, 'result.json'), JSON.stringify(result, null, 2));

    // Return job complete (synchronous)
    res.json({ id, resultUrl: `/result/${id}`, storage: `/storage/${id}/` });
  } catch (err) {
    console.error('Analyze error:', err);
    res.status(500).json({ error: 'Server error', detail: String(err.message) });
  }
});

// GET /result/:id JSON
app.get('/result/:id', (req, res) => {
  const id = req.params.id;
  const file = path.join(STORAGE_ROOT, id, 'result.json');
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Result not found' });
  res.sendFile(file);
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
