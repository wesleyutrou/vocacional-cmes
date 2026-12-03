import { useEffect, useState } from 'react';
import { urlArquivo } from '../lib/supabase.js';

export default function Avatar({ nome = '', foto, lg }) {
  const [url, setUrl] = useState(null);
  useEffect(() => { let vivo = true; urlArquivo('fotos', foto).then((u) => vivo && setUrl(u)); return () => { vivo = false; }; }, [foto]);
  const ini = nome.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return <div className={'avatar' + (lg ? ' lg' : '')}>{url ? <img src={url} alt="" /> : ini}</div>;
}
