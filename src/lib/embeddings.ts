import {
  pipeline,
  env,
  type FeatureExtractionPipeline,
} from "@xenova/transformers";

// Always fetch models from the HF Hub CDN, never look for local files on a server.
env.allowLocalModels = false;

const MODEL_ID = "Xenova/all-MiniLM-L6-v2"; // 384-dim, ~30MB, good quality/speed tradeoff

export type ProgressInfo = {
  status: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
};

/**
 * Lazily instantiate and cache the feature-extraction pipeline.
 * The model is downloaded once (browser caches it) and reused for every
 * embed() call after that - no server round trip involved.
 */
class EmbeddingPipelineSingleton {
  private static instance: Promise<FeatureExtractionPipeline> | null = null;

  static getInstance(progressCallback?: (p: ProgressInfo) => void) {
    if (!this.instance) {
      this.instance = pipeline("feature-extraction", MODEL_ID, {
        progress_callback: progressCallback,
      }) as Promise<FeatureExtractionPipeline>;
    }
    return this.instance;
  }
}

/**
 * Turn a piece of text into a normalized embedding vector.
 * Mean-pooling collapses per-token vectors into one sentence vector;
 * normalize:true makes cosine similarity equivalent to a plain dot product.
 */
export async function embed(
  text: string,
  progressCallback?: (p: ProgressInfo) => void,
): Promise<number[]> {
  const extractor =
    await EmbeddingPipelineSingleton.getInstance(progressCallback);
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
}
