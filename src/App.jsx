import { useEffect, useRef, useState } from 'react';
import { Game } from './game/game.js';
import { onAudioGesture } from './game/silentSwitch.js';

const KEYMAP = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ' ': 'jump', z: 'jump', Z: 'jump', x: 'jump', X: 'jump', Enter: 'jump',
};

function Pad({ k, label, className, game }) {
  const down = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    game.current?.press(k, true);
  };
  const up = (e) => {
    e.preventDefault();
    game.current?.press(k, false);
  };
  return (
    <button
      className={'pad ' + (className || '')}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={k}
    >
      {label}
    </button>
  );
}

export default function App() {
  const canvas = useRef(null);
  const game = useRef(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('alleytom-muted') === '1';
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    const g = new Game(canvas.current, { onPause: setPaused });
    game.current = g;
    window.__alleyTom = g;
    g.setMuted(muted);
    const kd = (e) => {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') return g.togglePause();
      if (e.key === 'm' || e.key === 'M') return setMuted((m) => !m);
      const k = KEYMAP[e.key];
      if (k) {
        e.preventDefault();
        if (!e.repeat) g.press(k, true);
      }
    };
    const ku = (e) => {
      const k = KEYMAP[e.key];
      if (k) g.press(k, false);
    };
    const vis = () => document.hidden && g.setPaused(true);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    document.addEventListener('visibilitychange', vis);
    // pausing suspends the audio, so don't let the same tap start it again
    const offGesture = onAudioGesture(() => !g.paused && g.snd.init());
    return () => {
      g.destroy();
      offGesture();
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    game.current?.setMuted(muted);
    try {
      localStorage.setItem('alleytom-muted', muted ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }, [muted]);

  return (
    <div className="app">
      <div className="stage">
        <div className="controls left">
          <div className="dpad">
            <Pad k="up" label="▲" className="up" game={game} />
            <Pad k="left" label="◀" className="lt" game={game} />
            <div className="hub" />
            <Pad k="right" label="▶" className="rt" game={game} />
            <Pad k="down" label="▼" className="dn" game={game} />
          </div>
        </div>
        <div className="screen">
          <canvas ref={canvas} onPointerDown={() => game.current?.tap()} />
        </div>
        <div className="controls right">
          <div className="utils">
            <button
              className="util pause"
              onPointerDown={(e) => {
                e.preventDefault();
                game.current?.togglePause();
              }}
              aria-label="pause"
            >
              {paused ? '▶' : 'II'}
              <small>{paused ? 'PLAY' : 'PAUSE'}</small>
            </button>
            <button
              className={'util sound' + (muted ? ' off' : '')}
              onPointerDown={(e) => {
                e.preventDefault();
                game.current?.snd.init();
                setMuted((m) => !m);
              }}
              aria-label="sound"
            >
              ♪<small>{muted ? 'OFF' : 'ON'}</small>
            </button>
          </div>
          <Pad k="jump" label="JUMP" className="jump" game={game} />
        </div>
      </div>
    </div>
  );
}
