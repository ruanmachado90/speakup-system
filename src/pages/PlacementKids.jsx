import { useEffect, useRef } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { montarResultado } from '../utils/placement';
import { db } from '../firebase';
import { APP_ID } from '../utils/constants';
import { PLACEMENT_COLLECTION } from '../constants/placement';

/**
 * Página pública do placement test Kids (link que a escola manda aos
 * responsáveis). O teste roda num iframe; quando termina, manda o resultado
 * por postMessage e esta página grava em artifacts/…/placement-tests.
 */
export default function PlacementKids() {
  const frame = useRef(null);

  useEffect(() => {
    document.title = 'SpeakUp Kids · Placement Test';
    const onMessage = async (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.source !== frame.current?.contentWindow) return;
      if (ev.data?.type !== 'su-placement-result') return;
      let ok = false;
      try {
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', PLACEMENT_COLLECTION), { ...montarResultado(ev.data.payload || {}), createdAt: serverTimestamp() });
        ok = true;
      } catch (err) {
        console.error('[PlacementKids] Erro ao gravar resultado:', err);
      }
      frame.current?.contentWindow?.postMessage({ type: 'su-placement-saved', ok }, window.location.origin);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={frame}
      src="/placement/kids-test.html"
      title="SpeakUp Kids · Placement Test"
      className="fixed inset-0 w-full h-full border-0"
      allow="autoplay"
    />
  );
}
