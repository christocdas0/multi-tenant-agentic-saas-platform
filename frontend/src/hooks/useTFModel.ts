import { useState, useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';

// ── useTFModel hook ───────────────────────────────────────────────────────────
// Client-side TensorFlow model loading and classification helper.

interface Prediction {
  className: string;
  probability: number;
}

interface UseTFModel {
  isModelLoading: boolean;
  classify: (imageEl: HTMLImageElement) => Promise<Prediction[]>;
  modelError: string | null;
}

export function useTFModel(): UseTFModel {
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [modelError, setModelError] = useState<string | null>(null);
  const modelRef = useRef<mobilenet.MobileNet | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadModel() {
      try {
        // Use WebGL backend for GPU acceleration
        await tf.setBackend('webgl');
        await tf.ready();

        const model = await mobilenet.load({ version: 2, alpha: 1.0 });
        if (!cancelled) {
          modelRef.current = model;
          setIsModelLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setModelError('Failed to load MobileNet model');
          setIsModelLoading(false);
        }
      }
    }

    loadModel();

    return () => {
      cancelled = true;
      // Dispose TF tensors to prevent WebGL memory leak
      tf.disposeVariables();
    };
  }, []);

  const classify = async (imageEl: HTMLImageElement): Promise<Prediction[]> => {
    if (!modelRef.current) throw new Error('Model not loaded');
    const predictions = await modelRef.current.classify(imageEl, 5);
    return predictions;
  };

  return { isModelLoading, classify, modelError };
}
