// app/page.tsx
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function Home() {
  const router = useRouter();
  const [freq, setFreq] = useState('');

  return (
    <main style={{ padding: 24 }}>
      <h1>周波数を合わせる</h1>
      <input
        value={freq}
        onChange={(e) => setFreq(e.target.value)}
        placeholder="例: 142.7"
      />
      <button
        onClick={() => {
          if (!freq) return;
          router.push(`/call/${encodeURIComponent(freq)}`);
        }}
      >
        接続
      </button>
    </main>
  );
}
