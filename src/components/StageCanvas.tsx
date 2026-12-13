import { useEffect, useRef } from 'react';
import { createShortStage, type StageApi } from '../scene/stage';
import type { Language } from '../lib/dialogue';

type Props = {
  onApi: (api: StageApi | null) => void;
  className?: string;
  language: Language;
};

export default function StageCanvas({ onApi, className, language }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<StageApi | null>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    const api = createShortStage({
      container: hostRef.current,
      onReady: (ready) => onApi(ready),
      previewPixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      language,
    });
    apiRef.current = api;
    return () => {
      api.dispose();
      apiRef.current = null;
      onApi(null);
    };
    // The stage owns its renderer for the lifetime of this view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    apiRef.current?.setLanguage(language);
  }, [language]);

  return (
    <div
      ref={hostRef}
      className={className}
      role="img"
      aria-label={`Animated 9:16 dorm-room scene: ${language === 'english' ? 'The $15 Wi-Fi Bill' : 'The ₹300 Wi-Fi Bill'}`}
      data-testid="three-stage"
    />
  );
}
