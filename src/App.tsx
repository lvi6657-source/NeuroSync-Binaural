import React, { useState, useEffect, useRef } from 'react';
import { AudioEngine, OscConfig, Waveform } from './lib/audio';
import { Play, Square, Plus, Trash2, Volume2, Clock, Activity, Power, Minus } from 'lucide-react';

const generateId = () => Math.random().toString(36).substr(2, 9);

const DEFAULT_OSC: Omit<OscConfig, 'id'> = {
  frequency: 200,
  volume: 0.5,
  type: 'sine',
  enabled: true,
};

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.8);
  
  const [leftOscillators, setLeftOscillators] = useState<OscConfig[]>([
    { ...DEFAULT_OSC, id: generateId(), frequency: 200 }
  ]);
  const [rightOscillators, setRightOscillators] = useState<OscConfig[]>([
    { ...DEFAULT_OSC, id: generateId(), frequency: 210 }
  ]);

  const [timerMinutes, setTimerMinutes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const engineRef = useRef<AudioEngine | null>(null);

  useEffect(() => {
    engineRef.current = new AudioEngine();
    return () => {
      engineRef.current?.ctx?.close();
    };
  }, []);

  // Sync audio state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (isPlaying) {
      engine.init();
      engine.start();
    } else {
      engine.stop();
    }

    engine.setMasterVolume(masterVolume);
    engine.syncChannel('left', leftOscillators);
    engine.syncChannel('right', rightOscillators);
  }, [isPlaying, masterVolume, leftOscillators, rightOscillators]);

  // Timer logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && timeLeft !== null && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => {
          if (prev && prev <= 1) {
            setIsPlaying(false);
            return null;
          }
          return prev ? prev - 1 : null;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, timeLeft]);

  const handlePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      setTimeLeft(timerMinutes > 0 ? timerMinutes * 60 : null);
    } else {
      if (timerMinutes > 0 && timeLeft === null) {
        setTimeLeft(timerMinutes * 60);
      }
      setIsPlaying(true);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col">
      {/* Header */}
      <header className="flex flex-col bg-[#111] border-b border-[#333]">
        <div className="flex justify-between items-center p-2 border-b border-[#222]">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-gray-300" />
            <h1 className="text-sm font-mono font-bold tracking-tighter">BINAURAL</h1>
          </div>
          <button
            onClick={handlePlayPause}
            className={`flex items-center justify-center gap-1 px-4 py-1 font-mono text-sm font-bold ${
              isPlaying ? 'bg-white text-black' : 'bg-[#333] text-white'
            }`}
          >
            {isPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {isPlaying ? 'STOP' : 'PLAY'}
          </button>
        </div>
        
        <div className="flex items-center justify-between p-2">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-gray-400" />
            <button className="w-8 h-8 bg-[#222] flex items-center justify-center active:bg-[#444]" onClick={() => setMasterVolume(Math.max(0, masterVolume - 0.05))}><Minus className="w-4 h-4"/></button>
            <span className="font-mono text-xs w-10 text-center">{Math.round(masterVolume * 100)}%</span>
            <button className="w-8 h-8 bg-[#222] flex items-center justify-center active:bg-[#444]" onClick={() => setMasterVolume(Math.min(1, masterVolume + 0.05))}><Plus className="w-4 h-4"/></button>
          </div>
          
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-gray-400" />
            <input 
              type="number" 
              value={timerMinutes || ''}
              onChange={(e) => {
                const val = parseInt(e.target.value) || 0;
                setTimerMinutes(Math.max(0, val));
                if (!isPlaying) setTimeLeft(val > 0 ? val * 60 : null);
              }}
              className="w-10 bg-[#222] text-center font-mono text-xs py-1 outline-none"
              placeholder="0"
            />
            <span className="font-mono text-xs text-gray-500">M</span>
            {timeLeft !== null && isPlaying && (
              <span className="font-mono text-xs text-white ml-2">{formatTime(timeLeft)}</span>
            )}
          </div>
        </div>
      </header>

      {/* Columns */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Channel */}
        <div className="flex-1 flex flex-col border-r border-[#333] overflow-y-auto">
          <div className="bg-[#111] p-2 flex justify-between items-center sticky top-0 z-10 border-b border-[#333]">
            <span className="font-mono text-xs font-bold text-gray-300">LEFT</span>
            <button onClick={() => setLeftOscillators([...leftOscillators, { ...DEFAULT_OSC, id: generateId() }])} className="p-1 bg-[#222] active:bg-[#444]">
              <Plus className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-col">
            {leftOscillators.map((osc) => (
              <OscillatorControl 
                key={osc.id} 
                osc={osc} 
                onUpdate={(u) => setLeftOscillators(leftOscillators.map(o => o.id === osc.id ? { ...o, ...u } : o))}
                onRemove={() => setLeftOscillators(leftOscillators.filter(o => o.id !== osc.id))}
              />
            ))}
          </div>
        </div>

        {/* Right Channel */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          <div className="bg-[#111] p-2 flex justify-between items-center sticky top-0 z-10 border-b border-[#333]">
            <span className="font-mono text-xs font-bold text-gray-300">RIGHT</span>
            <button onClick={() => setRightOscillators([...rightOscillators, { ...DEFAULT_OSC, id: generateId() }])} className="p-1 bg-[#222] active:bg-[#444]">
              <Plus className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-col">
            {rightOscillators.map((osc) => (
              <OscillatorControl 
                key={osc.id} 
                osc={osc} 
                onUpdate={(u) => setRightOscillators(rightOscillators.map(o => o.id === osc.id ? { ...o, ...u } : o))}
                onRemove={() => setRightOscillators(rightOscillators.filter(o => o.id !== osc.id))}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const OscillatorControl: React.FC<{ 
  osc: OscConfig, 
  onUpdate: (u: Partial<OscConfig>) => void,
  onRemove: () => void
}> = ({ 
  osc, 
  onUpdate, 
  onRemove 
}) => {
  const isNoise = osc.type === 'white' || osc.type === 'pink';

  return (
    <div className={`flex flex-col border-b border-[#333] ${osc.enabled ? 'bg-black' : 'bg-[#0a0a0a] opacity-50'}`}>
      <div className="flex justify-between items-center p-1 border-b border-[#222]">
        <button 
          onClick={() => onUpdate({ enabled: !osc.enabled })}
          className={`p-1 ${osc.enabled ? 'text-white' : 'text-gray-600'}`}
        >
          <Power className="w-3 h-3" />
        </button>
        <select 
          value={osc.type}
          onChange={(e) => onUpdate({ type: e.target.value as Waveform })}
          className="bg-transparent font-mono text-[10px] text-gray-300 outline-none uppercase text-center flex-1"
        >
          <option value="sine">SINE</option>
          <option value="square">SQUARE</option>
          <option value="sawtooth">SAW</option>
          <option value="triangle">TRI</option>
          <option value="white">WHITE NOISE</option>
          <option value="pink">PINK NOISE</option>
        </select>
        <button onClick={onRemove} className="p-1 text-gray-600">
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {!isNoise && (
        <FrequencyControl 
          value={osc.frequency} 
          onChange={(freq) => onUpdate({ frequency: freq })} 
        />
      )}

      <VolumeSquares 
        value={osc.volume} 
        onChange={(v) => onUpdate({ volume: v })} 
      />
    </div>
  );
}

function FrequencyControl({ value, onChange }: { value: number, onChange: (v: number) => void }) {
  const valueRef = useRef(value);
  useEffect(() => { valueRef.current = value; }, [value]);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const stepRef = useRef(0);

  const stop = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const start = (direction: 1 | -1) => {
    stop();
    const newValue = Math.max(1, Math.min(20000, valueRef.current + direction * 1));
    onChange(newValue);
    valueRef.current = newValue;
    stepRef.current = 0;

    timerRef.current = setInterval(() => {
      stepRef.current += 1;
      const amount = stepRef.current > 10 ? 100 : 10;
      const nextValue = Math.max(1, Math.min(20000, valueRef.current + direction * amount));
      onChange(nextValue);
      valueRef.current = nextValue;
    }, 500);
  };

  return (
    <div className="flex items-center justify-center gap-6 py-2 border-b border-[#222]">
      <button 
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start(-1); }} 
        onPointerUp={(e) => { e.currentTarget.releasePointerCapture(e.pointerId); stop(); }} 
        onPointerCancel={stop}
        className="p-3 text-gray-500 active:text-white touch-none"
      >
        <Minus className="w-5 h-5" />
      </button>
      <div className="font-mono text-lg text-white w-24 text-center">
        {Math.round(value)}
      </div>
      <button 
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start(1); }} 
        onPointerUp={(e) => { e.currentTarget.releasePointerCapture(e.pointerId); stop(); }} 
        onPointerCancel={stop}
        className="p-3 text-gray-500 active:text-white touch-none"
      >
        <Plus className="w-5 h-5" />
      </button>
    </div>
  );
}

function VolumeSquares({ value, onChange }: { value: number, onChange: (v: number) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const updateVolume = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percentage = x / rect.width;
    const steps = Math.round(percentage * 20);
    onChange(steps / 20);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateVolume(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isDragging) {
      updateVolume(e.clientX);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div 
      ref={containerRef}
      className="flex items-center justify-between h-10 px-2 touch-none cursor-pointer"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {Array.from({ length: 20 }).map((_, i) => {
        const isActive = i < Math.round(value * 20);
        return (
          <div 
            key={i} 
            className={`flex-1 h-5 mx-[1px] rounded-[1px] ${isActive ? 'bg-[#39ff14]' : 'bg-[#222]'}`}
          />
        );
      })}
    </div>
  );
}