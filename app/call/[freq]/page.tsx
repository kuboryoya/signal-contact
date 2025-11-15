// app/call/[freq]/page.tsx
'use client';

import { use, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import styles from './page.module.css';

type Props = { params: Promise<{ freq: string }> };

type ToneSource = 'self' | 'other' | null;

export default function CallPage({ params }: Props) {
  // 🔑 Next.js 15: params は Promise なので use() で解決
  const { freq } = use(params);
  const roomId = freq;
  const [lampOn, setLampOn] = useState(false);
  const [toneSource, setToneSource] = useState<ToneSource>(null);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Web Audio
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  // AudioContext 準備
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const AC =
      (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) {
      console.warn('Web Audio API not supported');
      return;
    }
    const ctx = new AC();
    audioCtxRef.current = ctx;

    return () => {
      ctx.close();
    };
  }, []);

  // lampOn / toneSource で音を制御
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (lampOn && toneSource) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (oscRef.current) {
        try {
          oscRef.current.stop();
        } catch {}
        oscRef.current.disconnect();
        oscRef.current = null;
      }
      if (gainRef.current) {
        gainRef.current.disconnect();
        gainRef.current = null;
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // 自分と相手でちょっとだけ周波数変える（遊び）
      const freqHz = toneSource === 'self' ? 550 : 700;

      osc.type = 'sine';
      osc.frequency.value = freqHz;
      gain.gain.value = 0.2;

      osc.connect(gain).connect(ctx.destination);
      osc.start();

      oscRef.current = osc;
      gainRef.current = gain;
    } else {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
        } catch {}
        oscRef.current.disconnect();
        oscRef.current = null;
      }
      if (gainRef.current) {
        gainRef.current.disconnect();
        gainRef.current = null;
      }
    }
  }, [lampOn, toneSource]);

  // Supabase Realtime チャンネル
  useEffect(() => {
    if (!roomId) return;

    const channelName = `room:${roomId}`;
    const channel = supabase.channel(channelName);

    channelRef.current = channel;

    channel.on(
      'broadcast',
      { event: 'key' },
      (payload) => {
        const data = payload.payload as {
          pressed: boolean;
          from: 'self' | 'other';
        };

        setLampOn(data.pressed);
        setToneSource(data.pressed ? data.from : null);
      },
    );

    channel.subscribe((status) => {
    });

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setLampOn(false);
      setToneSource(null);
    };
  }, [roomId]);

  const sendKeyEvent = async (pressed: boolean) => {
    const channel = channelRef.current;
    if (!channel) return;

    await channel.send({
      type: 'broadcast',
      event: 'key',
      payload: {
        pressed,
        from: 'self',
      },
    });
  };

  const handlePressStart = () => {
    audioCtxRef.current?.resume().catch(() => {});
    sendKeyEvent(true);
  };

  const handlePressEnd = () => {
    sendKeyEvent(false);
  };

  return (
    <main className={styles.main}>
      <div className={styles.panel}>
        <h1 className={styles.title}>周波数: {roomId}</h1>

        <div className={styles.centerBlock}>
          <div className={styles.lampRow}>
            <div
              aria-label="ランプ"
              className={`${styles.lamp} ${
                lampOn ? styles.lampOn : ''
              }`}
            />
            <span className={styles.lampLabel}>信号</span>
          </div>

          <button
            className={styles.sendButton}
            onMouseDown={handlePressStart}
            onMouseUp={handlePressEnd}
            onMouseLeave={handlePressEnd}
            onTouchStart={handlePressStart}
            onTouchEnd={handlePressEnd}
          >
            長押しで送信
          </button>
        </div>
      </div>
    </main>
  );
}
