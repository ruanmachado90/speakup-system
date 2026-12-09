import { useEffect, useRef } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { montarResultado } from '../utils/placement';
import { db } from '../firebase';
import { APP_ID } from '../utils/constants';
import { PLACEMENT_COLLECTION, PLACEMENT_TESTS } from '../constants/placement';

/**
 * Página pública de um placement test (link que a escola manda: /placement/kids,
 * /placement/adults…). O teste roda num iframe; quando termina, manda o
 * resultado por postMessage e esta página grava em artifacts/…/placement-tests.
 */
export default function PlacementPublic() {
  const { test } = useParams();
  const cfg = PLACEMENT_TESTS[test];
  const frame = useRef(null);

  useEffect(() => {
    if (!cfg) return undefined;
    document.title = cfg.titulo;
    const onMessage = async (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.source !== frame.current?.contentWindow) return;
      if (ev.data?.type !== 'su-placement-result') return;
      let ok = false;
      try {
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', PLACEMENT_COLLECTION), { ...montarResultado(ev.data.payload || {}, cfg.id), createdAt: serverTimestamp() });
        ok = true;
      } catch (err) {
        console.error('[PlacementPublic] Erro ao gravar resultado:', err);
      }
      frame.current?.contentWindow?.postMessage({ type: 'su-placement-saved', ok }, window.location.origin);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [cfg]);

  if (!cfg) return <Navigate to="/" replace />;
  return (
    <iframe
      ref={frame}
      src={cfg.src}
      title={cfg.titulo}
      className="fixed inset-0 w-full h-full border-0"
      allow="autoplay"
    />
  );
}
