import { env, pipeline } from '@huggingface/transformers';
import type { SpeechModelId } from '../types/caption';
import type { RawWhisperChunk } from '../utils/transcriptReconciler';

// Use browser Cache API with Hugging Face Hub public weights (free, zero API key)
env.allowLocalModels = false;

interface TranscribeRequest {
  type: 'transcribe';
  audio: Float32Array;
  modelId: SpeechModelId;
}

// Cache loaded pipeline instances per modelId in worker memory
const pipelineCache = new Map<string, Promise<unknown>>();

function getRepoForModel(modelId: SpeechModelId): string {
  return modelId === 'base' ? 'Xenova/whisper-base' : 'Xenova/whisper-tiny.en';
}

async function getTranscriber(modelId: SpeechModelId) {
  const repo = getRepoForModel(modelId);
  if (!pipelineCache.has(repo)) {
    const loader = pipeline('automatic-speech-recognition', repo, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: {
        status?: string;
        progress?: number;
        file?: string;
      }) => {
        self.postMessage({
          type: 'progress',
          status: info.status || 'loading',
          progress: typeof info.progress === 'number' ? info.progress : undefined,
          file: info.file,
        });
      },
    });
    pipelineCache.set(repo, loader);
  }
  return pipelineCache.get(repo);
}

self.addEventListener('message', async (event: MessageEvent<TranscribeRequest>) => {
  const { type, audio, modelId } = event.data;
  if (type !== 'transcribe') return;

  try {
    self.postMessage({
      type: 'progress',
      status: 'loading',
      progress: 0,
    });

    const transcriber = (await getTranscriber(modelId)) as (
      input: Float32Array,
      opts: Record<string, unknown>
    ) => Promise<{ text: string; chunks?: RawWhisperChunk[] }>;

    self.postMessage({
      type: 'progress',
      status: 'transcribing',
      progress: 100,
    });

    const output = await transcriber(audio, {
      return_timestamps: 'word',
      chunk_length_s: 30,
      stride_length_s: 5,
    });

    self.postMessage({
      type: 'result',
      text: output.text || '',
      chunks: Array.isArray(output.chunks) ? output.chunks : [],
    });
  } catch (err) {
    // Clear failed cached promise so user can retry cleanly
    pipelineCache.delete(getRepoForModel(modelId));
    self.postMessage({
      type: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Local speech model failed to load or transcribe audio.',
    });
  }
});
