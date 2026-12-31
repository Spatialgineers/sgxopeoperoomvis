// El sello del SGX Pass: una pieza que sirve el Summit, igual en todas las apps. Si no contesta, la app sigue igual.
import { useEffect, useRef } from 'react';
import { alCambiarPase, conecta, entra, sale } from './pase.js';
import { APP } from './misiones.js';

const URL_SELLO = 'https://summit.spatialgineers.com/pase/sello.js';

export function Sello({ guardado }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    if (!document.querySelector(`script[src="${URL_SELLO}"]`)) {
      document.head.append(Object.assign(document.createElement('script'), { type: 'module', src: URL_SELLO }));
    }
    let off = () => {}, vivo = true;
    customElements.whenDefined('sgx-pass').then(() => {
      if (!vivo) return;
      off = alCambiarPase((s, { pagado }) => { el.datos = s; if (pagado) el.gana?.(pagado); });
    });
    const prepara = () => { conecta().catch(() => {}); };
    el.addEventListener('sgx-pass:abre', prepara);
    el.addEventListener('sgx-pass:entra', entra);
    el.addEventListener('sgx-pass:sale', sale);
    return () => { vivo = false; off(); el.removeEventListener('sgx-pass:abre', prepara); el.removeEventListener('sgx-pass:entra', entra); el.removeEventListener('sgx-pass:sale', sale); };
  }, []);
  return <sgx-pass ref={ref} app={APP} lang="es" {...(guardado ? { guardado: '' } : {})} />;
}
