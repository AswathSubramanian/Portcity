import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 24, textAlign: 'center', color: '#1c1726' }}>
      <div>
        <h1 style={{ font: '400 64px/1.1 Pacifico, cursive', margin: '0 0 8px', color: '#fff', textShadow: '0 0 18px #ff3ea5' }}>Ashville</h1>
        <p style={{ margin: '0 0 20px', fontWeight: 600 }}>Turn your portfolio into a small city people can walk around.</p>
        <Link href="/demo" style={{ display: 'inline-block', padding: '12px 24px', borderRadius: 14, background: '#ff3ea5', color: '#fff', fontWeight: 800, textDecoration: 'none' }}>
          Walk the demo city
        </Link>
        <p style={{ marginTop: 16 }}><Link href="/app" style={{ color: '#1c1726', fontWeight: 700 }}>Build your own city</Link></p>
      </div>
    </main>
  );
}
