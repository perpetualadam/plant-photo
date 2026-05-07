import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui', padding: 24, maxWidth: 560 }}>
      <h1>Plant Photo BFF</h1>
      <p>
        POST JSON to <code>/api/identify</code> with <code>kind</code> (<code>plant</code> |{' '}
        <code>mushroom</code> | <code>insect</code>) and <code>imageBase64</code>. Set{' '}
        <code>PLANTNET_API_KEY</code> for plants and Kindwise keys for mushrooms and insects in <code>.env</code>.
      </p>
      <p>
        <Link href="https://my.plantnet.org/signup">Pl@ntNet (plants) →</Link>
        {' · '}
        <Link href="https://admin.kindwise.com/signup">Kindwise →</Link>
      </p>
    </main>
  );
}
