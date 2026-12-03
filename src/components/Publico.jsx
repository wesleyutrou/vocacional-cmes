// Moldura das páginas públicas (inscrição e pré-ficha), no estilo do site.
export default function Publico({ titulo, sub, children }) {
  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ background: 'var(--gold)', color: '#fff', padding: '28px 16px 24px' }}>
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', gap: 14, alignItems: 'center' }}>
          <img src="./escudo.png" alt="" style={{ width: 42, height: 56, objectFit: 'contain', background: '#fff', borderRadius: 10, padding: 4 }} />
          <div>
            <div className="small" style={{ color: '#f6e7cf' }}>Pastoral Vocacional · Carmelitas Mensageiros do Espírito Santo</div>
            <h1 style={{ color: '#fff' }}>{titulo}</h1>
          </div>
        </div>
        {sub && <p style={{ maxWidth: 640, margin: '12px auto 0', color: '#f6e7cf' }}>{sub}</p>}
      </header>
      <main className="wrap narrow" style={{ paddingBottom: 48 }}>{children}</main>
    </div>
  );
}
