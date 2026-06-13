export type Waveform = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'white' | 'pink';

export interface OscConfig {
  id: string;
  frequency: number;
  volume: number;
  type: Waveform;
  enabled: boolean;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  merger: ChannelMergerNode | null = null;
  
  leftNodes: Map<string, { source: OscillatorNode | AudioBufferSourceNode, gain: GainNode, type: Waveform }> = new Map();
  rightNodes: Map<string, { source: OscillatorNode | AudioBufferSourceNode, gain: GainNode, type: Waveform }> = new Map();

  whiteNoiseBuffer: AudioBuffer | null = null;
  pinkNoiseBuffer: AudioBuffer | null = null;

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.merger = this.ctx.createChannelMerger(2);
    this.masterGain = this.ctx.createGain();
    
    this.merger.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Create noise buffers
    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds
    this.whiteNoiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const whiteData = this.whiteNoiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      whiteData[i] = Math.random() * 2 - 1;
    }

    this.pinkNoiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const pinkData = this.pinkNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkData[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      pinkData[i] *= 0.11; // (roughly) compensate for gain
      b6 = white * 0.115926;
    }
  }

  start() {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume();
    }
  }

  stop() {
    if (this.ctx?.state === 'running') {
      this.ctx.suspend();
    }
  }

  setMasterVolume(vol: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.05);
    }
  }

  syncChannel(channel: 'left' | 'right', configs: OscConfig[]) {
    if (!this.ctx || !this.masterGain || !this.merger) return;

    const nodesMap = channel === 'left' ? this.leftNodes : this.rightNodes;
    const inputChannel = channel === 'left' ? 0 : 1;

    const currentIds = new Set(configs.map(c => c.id));

    // Remove old nodes
    for (const [id, node] of nodesMap.entries()) {
      if (!currentIds.has(id)) {
        node.source.stop();
        node.source.disconnect();
        node.gain.disconnect();
        nodesMap.delete(id);
      }
    }

    // Add or update nodes
    for (const config of configs) {
      let node = nodesMap.get(config.id);
      
      const isNoise = config.type === 'white' || config.type === 'pink';
      const wasNoise = node ? (node.type === 'white' || node.type === 'pink') : false;

      if (node && isNoise !== wasNoise) {
        node.source.stop();
        node.source.disconnect();
        node.gain.disconnect();
        nodesMap.delete(config.id);
        node = undefined;
      }

      if (!node) {
        const gain = this.ctx.createGain();
        
        let source: OscillatorNode | AudioBufferSourceNode;
        
        if (isNoise) {
          source = this.ctx.createBufferSource();
          source.buffer = config.type === 'white' ? this.whiteNoiseBuffer : this.pinkNoiseBuffer;
          source.loop = true;
        } else {
          source = this.ctx.createOscillator();
          source.type = config.type as OscillatorType;
        }

        source.connect(gain);
        gain.connect(this.merger, 0, inputChannel);
        source.start();
        
        node = { source, gain, type: config.type };
        nodesMap.set(config.id, node);
      }

      if (node.type !== config.type) {
        if (!isNoise) {
          (node.source as OscillatorNode).type = config.type as OscillatorType;
        } else {
          (node.source as AudioBufferSourceNode).buffer = config.type === 'white' ? this.whiteNoiseBuffer : this.pinkNoiseBuffer;
        }
        node.type = config.type;
      }

      if (!isNoise) {
        (node.source as OscillatorNode).frequency.setTargetAtTime(config.frequency, this.ctx.currentTime, 0.05);
      }
      
      const targetVolume = config.enabled ? config.volume : 0;
      node.gain.gain.setTargetAtTime(targetVolume, this.ctx.currentTime, 0.05);
    }
  }
}
