// Arquivos escolhidos no celular: a imagem vira um JPEG menor (sobe leve no 4G e cabe no rascunho da aba) e volta a
// ser um arquivo na hora de enviar.
export function reduzir(file, lado = 1000) {
  return new Promise((ok, falha) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}

export const lerComoUrl = (file) => new Promise((ok, falha) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => falha(r.error);
  r.readAsDataURL(file);
});

export const paraArquivo = (dataUrl, nome = 'rosto.jpg') => {
  const [cab, b64] = dataUrl.split(',');
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  return new File([u], nome, { type: cab.match(/:(.*?);/)?.[1] || 'image/jpeg' });
};
